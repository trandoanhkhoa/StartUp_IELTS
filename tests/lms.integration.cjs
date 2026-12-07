// Run from the frontend root after npm run build and the following command in the backend root:
// dotnet build Startup_IELTS/Startup_IELTS.csproj -o obj/phase8-build
// Then run node tests/lms.integration.cjs from the frontend root.
// Requires Playwright Chromium and a local PostgreSQL account with permission to create a disposable database.
const {Client}=require('pg');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {randomUUID,createHmac}=require('node:crypto');
const {spawn}=require('node:child_process');
const backend=resolve('../StartUp_IELTS_Backend/Startup_IELTS');
const connection = process.env.ConnectionStrings__DefaultConnection ?? JSON.parse(
 readFileSync(resolve(process.env.APPDATA, 'Microsoft/UserSecrets/startup-ielts-local/secrets.json'), 'utf8').replace(/^\uFEFF/, '')
)['ConnectionStrings:DefaultConnection'];
const entries=Object.fromEntries(connection.split(';').filter(s=>s.includes('=')).map(s=>[s.slice(0,s.indexOf('=')).trim().toLowerCase(),s.slice(s.indexOf('=')+1)]));
if (!['localhost','127.0.0.1'].includes(entries.host)) throw Error('Expected local PostgreSQL');
const db='lms_qa_'+randomUUID().replaceAll('-','');
const options={host:entries.host,port:Number(entries.port),user:entries.username,password:entries.password};
const admin=new Client({...options,database:'postgres'});
const fixture=new Client({...options,database:db});
const [teacher,other,student,peer,klass,foreignClass,template,course,lesson]=Array.from({length:9},()=>randomUUID());
const key=randomUUID()+randomUUID();
const [administrator,assignment,recipient]=Array.from({length:3},()=>randomUUID());
let app,created=false,connected=false;
const port=18580;
const root='http://127.0.0.1:'+port;
const token=(id,role)=>{
 const part=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const body=part({alg:'HS256',typ:'JWT'})+'.'+part({nameid:id,role,iss:'phase8',aud:'phase8',exp:Math.floor(Date.now()/1000)+300});
 return body+'.'+createHmac('sha256',key).update(body).digest('base64url');
};
async function http(label,path,expected,id,role,method='GET',data){
 const result=await fetch(root+'/api'+path,{method,headers:{...(id?{Authorization:'Bearer '+token(id,role)}:{}),'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(result.status!==expected) throw Error(label+' expected '+expected+' got '+result.status);
 console.log('PASS '+label);
 return result.status===204 ? null : result.json().catch(()=>null);
}
(async()=>{
 await admin.connect();
 try {
  await admin.query('CREATE DATABASE '+db); created=true;
  await fixture.connect(); connected=true;
  await fixture.query(`CREATE TABLE reading_tests (id bigint PRIMARY KEY, title text, source text, book text, minutes integer);
    INSERT INTO reading_tests VALUES (1,'Reading fixture','fixture','1',60);
    CREATE TABLE listening_quizzes (id bigint PRIMARY KEY, title text);
    INSERT INTO listening_quizzes VALUES (1,'Listening fixture');
    CREATE TABLE listening (listening_id bigint PRIMARY KEY, lesson_name text);
    INSERT INTO listening VALUES (1,'Dictation fixture');
    CREATE TABLE roles (id integer PRIMARY KEY, name text);
    CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), full_name text, email text UNIQUE, role_id integer REFERENCES roles(id),
      is_active boolean DEFAULT true, password_hash text, created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now());
    INSERT INTO roles VALUES (1,'Teacher'),(2,'Student'),(3,'Admin');`);
  for(const migration of ['001_google_login.sql','002_student_practice.sql','003_classrooms.sql','004_assignments_resources.sql','005_course_builder.sql','006_student_feedback.sql','007_access_permissions.sql']){
   await fixture.query(readFileSync(resolve(backend,'Database',migration),'utf8'));
  }
  for(const [id,name,role] of [[teacher,'Teacher',1],[other,'Other',1],[student,'Student',2],[peer,'Peer',2],[administrator,'Administrator',3]]){
   await fixture.query('INSERT INTO users (id, full_name, email, role_id) VALUES ($1,$2,$3,$4)',[id,name,name.toLowerCase()+'@example.invalid',role]);
  }
  await fixture.query('INSERT INTO classrooms (id,teacher_id,name,join_code) VALUES ($1,$2,\'Class\',\'AAAAAAAAAAAAAAAA\'),($3,$4,\'Other class\',\'BBBBBBBBBBBBBBBB\')',[klass,teacher,foreignClass,other]);
  await fixture.query('INSERT INTO classroom_members (classroom_id,student_id) VALUES ($1,$2),($1,$3)',[klass,student,peer]);
  const content=JSON.stringify({title:'Course',lessons:[{id:lesson,title:'Lesson',exercises:[],materials:[]}]});
  await fixture.query('INSERT INTO course_templates VALUES ($1,$2,$3,$4,NULL)',[template,teacher,content,randomUUID()]);
  await fixture.query('INSERT INTO class_courses VALUES ($1,$2,$3,$4)',[course,klass,template,content]);
  await fixture.query(`INSERT INTO class_assignments VALUES ($1,$2,'reading',1,0,'Assignment','',now(),now())`,[assignment,klass]);
  await fixture.query('INSERT INTO assignment_recipients VALUES ($1,$2,$3,now())',[recipient,assignment,student]);
  await fixture.query(`INSERT INTO practice_attempts (id,user_id,kind,exercise_id,title,completed_at,result,assignment_recipient_id)
    VALUES ($1,$2,'reading',1,'Assignment',now(),'{}',$3)`,[randomUUID(),student,recipient]);
  await fixture.query('INSERT INTO class_course_progress VALUES ($1,$2,$3,now())',[course,student,lesson]);
  app=spawn('dotnet',[resolve(backend,'../obj/phase8-build/Startup_IELTS.dll')],{
   cwd:backend,windowsHide:true,stdio:['ignore','ignore','ignore'],
   env:{...process.env,ASPNETCORE_URLS:root,ASPNETCORE_ENVIRONMENT:'Production',Jwt__Issuer:'phase8',Jwt__Audience:'phase8',Jwt__Key:key,Google__ClientId:'phase8-test.apps.googleusercontent.com',
    ConnectionStrings__DefaultConnection:connection.replace(/Database=[^;]*/i,'Database='+db)}
  });
  for(let i=0;i<50;i++){
   if(app.exitCode!==null) throw Error('Backend process exited');
   try {await fetch(root); break;} catch {if(i===49) throw Error('Backend did not start'); await new Promise(r=>setTimeout(r,200));}
  }
  const signup={name:'New student',email:'signup@example.invalid',password:'Phase8-Signup!Test',role:'Admin'};
  await http('registration checks required fields', '/auth/register', 400, undefined, undefined, 'POST', {});
  await http('register', '/auth/register', 200, undefined, undefined, 'POST', signup);
  const registered=await fixture.query('SELECT users.id, roles.name FROM users JOIN roles ON roles.id=users.role_id WHERE users.email=$1',[signup.email]);
  if(registered.rows[0]?.name!=='Student') throw Error('Unexpected public registration role');
  await http('invalid Google token rejected','/auth/google-login',401,undefined,undefined,'POST',{idToken:'invalid'});
  await http('student joins by class code','/student/classes/join',204,student,'Student','POST',{code:'BBBBBBBBBBBBBBBB'});
  const foreignAssignment=randomUUID(), foreignRecipient=randomUUID(), foreignAttempt=randomUUID();
  await fixture.query(`INSERT INTO class_assignments VALUES ($1,$2,'reading',1,0,'Other class submission','',now(),now())`,[foreignAssignment,foreignClass]);
  await fixture.query('INSERT INTO assignment_recipients VALUES ($1,$2,$3,NULL)',[foreignRecipient,foreignAssignment,student]);
  await fixture.query(`INSERT INTO practice_attempts (id,user_id,kind,exercise_id,title,completed_at,result,assignment_recipient_id)
    VALUES ($1,$2,'reading',1,'Other class submission',now(),'{}',$3)`,[foreignAttempt,student,foreignRecipient]);
  const ownAttempt=randomUUID();
  await http('student starts practice','/student/attempts/'+ownAttempt,204,student,'Student','PUT',{kind:'reading',exerciseId:1,section:0});
  await http('student completes practice','/student/attempts/'+ownAttempt,204,student,'Student','PUT',{kind:'reading',exerciseId:1,section:0,result:{answers:[]}});
  await http('student retrieves own result','/student/attempts/'+ownAttempt,200,student,'Student');
  await http('peer cannot retrieve result','/student/attempts/'+ownAttempt,404,peer,'Student');
  const activity=await http('teacher recent activity','/classrooms/activity',200,teacher,'Teacher');
  if(activity.length!==1||activity[0].title!=='Assignment') throw Error('Unexpected activity outside managed class');
  for (const kind of ['listening', 'dictation']) {
   const attemptPath = '/student/attempts/' + randomUUID();
   await http('student starts ' + kind, attemptPath, 204, student, 'Student', 'PUT', {kind, exerciseId: 1, section: 0});
   await http('student finishes ' + kind, attemptPath, 204, student, 'Student', 'PUT',
    {kind, exerciseId: 1, section: 0, result: {answers: [], correct: 0, total: 1}});
   await http('student reads saved ' + kind + ' result', attemptPath, 200, student, 'Student');
  }
  const vocab={term:'Example',kind:'reading',exerciseId:1,section:0};
  await http('student saves vocabulary','/student/vocabulary',200,student,'Student','POST',vocab);
  const repeated=await http('vocabulary deduplicates','/student/vocabulary',200,student,'Student','POST',{...vocab,term:'example'});
  if(repeated.added) throw Error('Duplicate vocabulary saved');
  const words=await http('student reads vocabulary','/student/vocabulary',200,student,'Student');
  const word='/student/vocabulary/'+words[0].id;
  await http('peer cannot edit vocabulary',word,404,peer,'Student','PUT',{term:'Example',mastered:true});
  await http('student edits vocabulary',word,204,student,'Student','PUT',{term:'Example',meaning:'Meaning',mastered:true});
  await http('student deletes vocabulary',word,204,student,'Student','DELETE');
  const assignments='/classrooms/'+klass+'/assignments';
  const task=await http('teacher assigns one student',assignments,201,teacher,'Teacher','POST',
    {kind:'reading',exerciseId:1,section:0,deadline:new Date(Date.now()+86400000).toISOString(),studentIds:[peer]});
  const peerTasks=await http('student lists personal assignments','/student/classes/'+klass+'/assignments',200,peer,'Student');
  const assignedTask=peerTasks.assignments.find(item=>item.id===task.id);
  if(!assignedTask) throw Error('Assigned task missing');
  const submit={kind:'reading',exerciseId:1,section:0,assignmentId:task.id,result:{answers:[]}};
  const submitRoute='/student/attempts/'+assignedTask.recipientId;
  await http('other student cannot submit assignment',submitRoute,404,student,'Student','PUT',submit);
  await http('recipient submits assignment',submitRoute,204,peer,'Student','PUT',submit);
  const complete=assignments+'/'+task.id+'/recipients/'+assignedTask.recipientId+'/complete';
  await http('teacher confirms assignment',complete,204,teacher,'Teacher','POST');
  const progress='/classrooms/'+klass+'/courses/'+course+'/progress/'+lesson;
  await http('member records course progress',progress,204,peer,'Student','PUT');
  await http('course progress is idempotent',progress,204,peer,'Student','PUT');
  const templates = '/classrooms/course-templates';
  const draft = {title: 'Snapshot source', lessons: [{
   id: randomUUID(), title: 'First lesson', materials: [],
   exercises: [{id: randomUUID(), kind: 'reading', exerciseId: 1, section: 0}]
  }]};
  const newTemplate = await http('teacher creates course template', templates, 201, teacher, 'Teacher', 'POST', draft);
  const templatePath = templates + '/' + newTemplate.id;
  const publication = await http('teacher deploys template', templatePath + '/publish', 201, teacher, 'Teacher', 'POST', {classId: klass});
  await http('teacher edits template after deployment', templatePath, 200, teacher, 'Teacher', 'PUT',
   {revision: newTemplate.revision, content: {...draft, title: 'Edited template'}});
  const deployed = await http('student opens published course', '/classrooms/' + klass + '/courses', 200, peer, 'Student');
  if (deployed.find(item => item.id === publication.id)?.content.title !== draft.title) throw Error('Published snapshot changed');
  await fixture.query('DELETE FROM class_courses WHERE id=$1', [publication.id]);
  await fixture.query('DELETE FROM course_templates WHERE id=$1', [newTemplate.id]);
  const upload=async (bytes,name)=>{
   const form=new FormData();
   form.append('title','Resource');
   form.append('category','PDF');
   form.append('file',new Blob([bytes]),name);
   return fetch(root+'/api/classrooms/'+klass+'/resources',{method:'POST',headers:{Authorization:'Bearer '+token(teacher,'Teacher')},body:form});
  };
  const oversized=await upload(Buffer.alloc(10*1024*1024+1),'oversized.pdf');
  if(oversized.status!==400) throw Error('Oversized upload was not rejected: '+oversized.status);
  const unsupported=await upload('Not a PDF','fake.pdf');
  if(unsupported.status!==400) throw Error('Invalid PDF was not rejected');
  const resource=await upload('%PDF-1.4\n% test fixture\n%%EOF','fixture.pdf');
  if(resource.status!==201) throw Error('Valid PDF fixture rejected: '+resource.status);
  console.log('PASS unsupported and oversized resource files rejected');
  const file=await resource.json();
  const download='/classrooms/'+klass+'/resources/'+file.id+'/download';
  await http('member can download protected resource',download,200,student,'Student');
  await http('other teacher cannot download resource',download,404,other,'Teacher');
  await fixture.query('UPDATE classrooms SET archived_at=now() WHERE id=$1',[klass]);
  await http('archived class rejects changes to assignment completion',complete,404,teacher,'Teacher','POST');
  await fixture.query('UPDATE classrooms SET archived_at=NULL WHERE id=$1',[klass]);
  await fixture.query('DELETE FROM classroom_members WHERE classroom_id=$1',[foreignClass]);
  await fixture.query('DELETE FROM class_assignments WHERE id IN ($1,$2)',[task.id,foreignAssignment]);
  await fixture.query('DELETE FROM practice_attempts WHERE id <> (SELECT id FROM practice_attempts WHERE assignment_recipient_id=$1)',[recipient]);
  await fixture.query('DELETE FROM class_course_progress WHERE student_id=$1',[peer]);
  await fixture.query('DELETE FROM users WHERE id=$1',[registered.rows[0].id]);
  const route='/admin/lms';
  const asAdmin=(label,path,status,method,data)=>http(label,path,status,administrator,'Admin',method,data);
  const verify=(condition,label)=>{if(!condition) throw Error(label);};
  await http('anonymous denied',route+'/dashboard',401);
  await http('teacher denied dashboard',route+'/dashboard',403,teacher,'Teacher');
  await http('student denied account updates',route+'/accounts/Student/'+peer+'/status',403,student,'Student','PUT',{active:false});
  const overview=await asAdmin('system dashboard',route+'/dashboard',200);
  verify(overview.students===2&&overview.teachers===2&&overview.classrooms===2&&overview.courses===1&&
    overview.assigned===1&&overview.submitted===1&&overview.completed===1,'Invalid dashboard counts');
  const scoped=await asAdmin('empty class dashboard filter',route+'/dashboard?classId='+foreignClass,200);
  verify(scoped.classrooms===1&&scoped.students===0&&scoped.assigned===0,'Invalid scoped counts');
  const list=await asAdmin('class statistics', '/classrooms',200);
  const detail=list.find(item=>item.id===klass);
  verify(detail.courses[0]==='Course'&&detail.assignmentsCount===1&&detail.completedCount===1,'Invalid class statistics');
  const studentInfo=await asAdmin('student profile and progress',route+'/accounts/Student/'+student,200);
  verify(studentInfo.recent[0].title==='Assignment'&&studentInfo.completed===1&&studentInfo.courseItemsCompleted===1,'Invalid student progress');
  const teacherInput={name:'Created Teacher',email:'created@example.invalid',password:'Phase7-Test!Password'};
  const account=await asAdmin('create teacher account',route+'/teachers',201,'POST',teacherInput);
  await asAdmin('duplicate email is rejected',route+'/teachers',409,'POST',{...teacherInput,email:teacherInput.email.toUpperCase()});
  await asAdmin('edit teacher',route+'/teachers/'+account.id,204,'PUT',{name:'Edited Teacher',email:'updated@example.invalid'});
  const teacherInfo=await asAdmin('read edited teacher profile',route+'/accounts/Teacher/'+account.id,200);
  verify(teacherInfo.profile.name==='Edited Teacher'&&teacherInfo.profile.email==='updated@example.invalid','Incorrect teacher profile');
  await http('created teacher can sign in','/auth/login',200,undefined,undefined,'POST',{email:'updated@example.invalid',password:teacherInput.password});
  await asAdmin('disable student',route+'/accounts/Student/'+student+'/status',204,'PUT',{active:false});
  await http('disabled student cannot use bearer session','/student/classes',401,student,'Student');
  await asAdmin('enable student',route+'/accounts/Student/'+student+'/status',204,'PUT',{active:true});
  await http('enabled student can access classes','/student/classes',200,student,'Student');
  const classInput={name:'Reassigned Class',description:'',teacherId:account.id};
  await http('teacher cannot transfer class','/classrooms/'+klass,403,teacher,'Teacher','PUT',classInput);
  await asAdmin('student cannot be assigned as teacher','/classrooms/'+klass,400,'PUT',{...classInput,teacherId:student});
  await asAdmin('assign new teacher to existing class','/classrooms/'+klass,204,'PUT',classInput);
  await http('former teacher loses access','/classrooms/'+klass+'/students',404,teacher,'Teacher');
  await http('new teacher has access','/classrooms/'+klass+'/students',200,account.id,'Teacher');
  const courses=await asAdmin('course structure and deployment',route+'/courses',200);
  verify(courses[0].content.lessons[0].id===lesson&&courses[0].classrooms[0].id===klass,'Invalid course structure');
  await asAdmin('archive course template',route+'/courses/'+template+'/status',204,'PUT',{archived:true});
  const archived=await asAdmin('archival persists',route+'/courses',200);
  verify(archived[0].archivedAt&&archived[0].classrooms.length===1,'Course archival altered deployment');
  await http('student still sees deployed course','/classrooms/'+klass+'/courses',200,student,'Student');
  await asAdmin('restore course template',route+'/courses/'+template+'/status',204,'PUT',{archived:false});
  await http('new teacher can create a feedback note','/classrooms/'+klass+'/students/'+student+'/feedback',201,account.id,'Teacher','POST',{body:'Regression feedback'});
  await http('student can still read feedback','/student/classes/'+klass+'/feedback',200,student,'Student');
  const permissions='/admin/permissions';
  await http('teacher cannot manage permissions',permissions+'/roles',403,teacher,'Teacher');
  const rules=await asAdmin('read permission defaults',permissions+'/roles',200);
  const studentRules={...rules.Student,'classes.view':false};
  await asAdmin('save Student permissions',permissions+'/roles/Student',204,'PUT',studentRules);
  await http('role deny blocks API', '/student/classes',403,student,'Student');
  const studentPermission=permissions+'/users/'+student;
  await asAdmin('allow user override',studentPermission,204,'PUT',{'classes.view':true});
  await http('override allow takes priority', '/student/classes',200,student,'Student');
  await http('peer continues inheriting role deny', '/student/classes',403,peer,'Student');
  await asAdmin('return to inheritance',studentPermission,204,'PUT',{'classes.view':null});
  await http('inherited deny applies again', '/student/classes',403,student,'Student');
  await asAdmin('restore Student permissions',permissions+'/roles/Student',204,'PUT',rules.Student);
  await asAdmin('deny user override',studentPermission,204,'PUT',{'classes.view':false});
  await http('override deny takes priority', '/student/classes',403,student,'Student');
  await asAdmin('clear user override',studentPermission,204,'PUT',{});

  const web=require('node:http').createServer((req,res)=>{
   const path=new URL(req.url,'http://localhost').pathname;
   const file=path.startsWith('/assets/')?resolve('dist','.'+path):resolve('dist/index.html');
   try {
    const type=file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html';
    res.writeHead(200,{'Content-Type':type});
    res.end(readFileSync(file));
   } catch {res.writeHead(404).end();}
  });
  await new Promise((done,fail)=>web.once('error',fail).listen(18581,'127.0.0.1',done));
  let browser;
  try {
   browser=await require('playwright').chromium.launch({headless:true});
   const page=await browser.newPage();
   page.setDefaultTimeout(6500);
   const pageErrors=[];
   page.on('pageerror',error=>pageErrors.push(error.message));
   const address='http://127.0.0.1:18581';
   await page.addInitScript(value=>localStorage.setItem('token',value),token(administrator,'Admin'));
   await page.route('**/*',route=>route.request().url().startsWith(address) ? route.continue() : route.abort());
   await page.route('**/api/**',async route=>{
    const req=route.request();
    const requestUrl=new URL(req.url());
    const cors={'access-control-allow-origin':address,'access-control-allow-methods':'GET,POST,PUT,OPTIONS',
     'access-control-allow-headers':'authorization,content-type,accept'};
    if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:cors});return;}
    const response=await fetch(root+requestUrl.pathname+requestUrl.search,{
     method:req.method(),headers:{authorization:req.headers().authorization??'','content-type':'application/json'},
     body:req.postData()??undefined
    });
    await route.fulfill({status:response.status,headers:{...cors,'content-type':'application/json'},body:await response.text()});
   });
   await page.goto(address+'/admin-dashboard',{waitUntil:'domcontentloaded'});
   await page.getByRole('heading',{name:'Tổng quan LMS'}).waitFor();
   await page.getByText('Tiến độ bài tập được giao',{exact:true}).waitFor();
   await page.getByRole('combobox',{name:'Tìm và lọc theo lớp'}).fill('Other class');
   await page.getByRole('option',{name:/Other class/}).click();
   await page.getByText('Chưa có lượt giao bài.',{exact:true}).waitFor();
   console.log('PASS browser dashboard class filter');
   await page.goto(address+'/admin-teachers',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:'Tạo tài khoản giáo viên'}).click();
   const form=page.getByRole('dialog');
   await form.getByLabel('Họ tên').fill('Browser Teacher');
   await form.getByLabel('Email').fill('browser@example.invalid');
   await form.getByLabel(/Mật khẩu/).fill('Browser-Test!Password');
   await form.getByRole('button',{name:'Lưu',exact:true}).click();
   await page.getByText('Browser Teacher',{exact:true}).waitFor();
   console.log('PASS browser teacher creation');
   await page.goto(address+'/admin-detailstudent?id='+student,{waitUntil:'domcontentloaded'});
   await page.getByText('Tiến độ học tập',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Vô hiệu hóa',exact:true}).click();
   await page.getByRole('button',{name:'Xác nhận',exact:true}).click();
   await page.getByText('Đã vô hiệu hóa',{exact:true}).waitFor();
   console.log('PASS browser student status update');
   await page.goto(address+'/admin-class',{waitUntil:'domcontentloaded'});
   const classCard=page.getByRole('article').filter({hasText:'Reassigned Class'});
   await classCard.getByRole('button',{name:'Sửa lớp'}).click();
   await page.getByRole('combobox',{name:/Giáo viên phụ trách/}).click();
   await page.getByRole('option',{name:'Teacher',exact:true}).click();
   await page.getByRole('button',{name:'Lưu lớp'}).click();
   await classCard.getByText('Teacher · 2 học sinh',{exact:true}).waitFor();
   await classCard.getByRole('link',{name:'Bài tập và tài liệu'}).click();
   await page.getByRole('heading',{name:'Nhận xét học sinh'}).waitFor();
   console.log('PASS browser class transfer and existing class work');
   await page.goto(address+'/admin-course',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:/Course.*1 lớp/}).click();
   await page.getByText('Lesson',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Lưu trữ khóa học'}).click();
   await page.getByRole('button',{name:'Khôi phục khóa học'}).waitFor();
   console.log('PASS browser course details and archival');
   await page.goto(address+'/admin-settings',{waitUntil:'domcontentloaded'});
   const classroomView=page.getByRole('checkbox',{name:'Xem danh sách lớp học',exact:true});
   await classroomView.and(page.locator(':enabled')).waitFor();
   await classroomView.uncheck();
   await page.getByRole('button',{name:'Lưu thay đổi'}).click();
   await page.getByText('Đã lưu phân quyền.',{exact:true}).waitFor();
   await page.reload({waitUntil:'domcontentloaded'});
   await classroomView.and(page.locator(':enabled')).waitFor();
   verify(!(await classroomView.isChecked()),'Role setting did not persist after reload');
   await page.getByRole('tab',{name:'Tùy chỉnh theo User'}).click();
   await page.getByRole('button',{name:/teacher@example.invalid/}).click();
   await classroomView.click();
   await page.getByRole('button',{name:'Lưu override'}).click();
   await page.getByText('Đã lưu phân quyền.',{exact:true}).waitFor();
   await http('browser override allows Teacher back in','/classrooms',200,teacher,'Teacher');
   console.log('PASS browser role and user permission editing');
   verify(pageErrors.length===0,'Browser runtime error: '+pageErrors.join(', '));
  } finally {
   if(browser) await browser.close();
   await new Promise(done=>web.close(done));
  }
 } finally {
  if(app) app.kill();
  if(connected) await fixture.end();
  try {if(created) await admin.query('DROP DATABASE '+db+' WITH (FORCE)');}
  finally {await admin.end();}
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
