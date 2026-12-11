const grammar = [
  ["My sister ___ English every evening.", ["study", "studies", "studying", "is study"], 1],
  ["There ___ two keys on the table.", ["is", "has", "are", "have"], 2],
  ["I usually go to work ___ bus.", ["by", "on", "with", "at"], 0],
  ["We have lived here ___ 2021.", ["during", "for", "since", "until"], 2],
  ["If the bus is late, we ___ a taxi.", ["will take", "took", "would have taken", "had taken"], 0],
  ["The report ___ by the research team last week.", ["has written", "wrote", "is writing", "was written"], 3],
  ["Could you tell me ___?", ["where is the station", "where the station is", "where does the station", "the station where is"], 1],
  ["Although the solution is costly, it may be more ___ in the long run.", ["benefit", "beneficial", "benefited", "beneficially"], 1],
  ["By the time we arrived, the lecture ___.", ["has already started", "already starts", "had already started", "will already start"], 2],
  ["The survey, ___ findings were published in June, included 600 participants.", ["whose", "which", "who", "whom"], 0],
  ["There was a sharp ___ in demand when prices fell.", ["raise", "rise", "arise", "risen"], 1],
  ["The results should be interpreted with caution. Here, caution means ___.", ["enthusiasm", "speed", "care", "certainty"], 2],
  ["The supervisor insisted that each application ___ separately.", ["be reviewed", "reviews", "was reviewing", "has reviewed"], 0],
  ["Rarely ___ such a rapid change in consumer behaviour.", ["researchers have observed", "researchers observed", "did researchers have observed", "have researchers observed"], 3],
  ["Had the researchers collected more data, they ___ a stronger conclusion.", ["draw", "will draw", "would have drawn", "have drawn"], 2],
  ["The evidence lends ___ to the claim that the policy changed commuting habits.", ["weight", "height", "size", "depth"], 0],
];

export const writingTasks = [
  {
    id: "summary",
    title: "Task 1 · Tóm tắt dữ liệu",
    minimum: 150,
    prompt: "The table shows the percentage of workers in Northbridge using four modes of transport to commute in 2015 and 2025. Summarise the main features and make comparisons where relevant.",
    data: [
      ["Car", 58, 43],
      ["Bus or train", 22, 28],
      ["Bicycle", 8, 17],
      ["Walking", 12, 12],
    ],
  },
  {
    id: "essay",
    title: "Task 2 · Viết luận",
    minimum: 250,
    prompt: "Some people believe public transport should be free for everyone. Others think passengers should pay for the service. Discuss both views and give your own opinion.",
  },
];

export const writingCriteria = [
  "Đáp ứng yêu cầu đề bài",
  "Mạch lạc và liên kết",
  "Vốn từ",
  "Phạm vi và độ chính xác ngữ pháp",
];

export function createSections(bicycle) {
  return [
    { title: "Ngữ pháp & Từ vựng", groups: [{ title: "Chọn đáp án phù hợp nhất", questions: grammar }] },
    {
      title: "Đọc hiểu",
      groups: [
        {
          title: "Saturday at Mill Lane Library",
          passage: [
            "From 3 May, Mill Lane Library will open at 10 a.m. on Saturdays instead of 9 a.m. It will still close at 4 p.m. The children's room will be closed for repairs that first Saturday, but families can collect reserved books at the main desk.",
            "The free introduction to the library begins at 11 a.m. Please book online by Thursday. Visitors without a library card may join the tour, but will need a card to borrow books.",
          ],
          questions: [
            ["When will the library open on Saturdays from 3 May?", ["9 a.m.", "10 a.m.", "11 a.m.", "4 p.m."], 1],
            ["Where can families pick up reserved books on 3 May?", ["At the main desk", "In the children's room", "In the repair office", "At the tour meeting point"], 0],
            ["The notice says the tour costs money.", ["True", "False", "Not given"], 1],
            ["The notice says how long the tour lasts.", ["True", "False", "Not given"], 2],
          ],
        },
        bicycle,
        {
          title: "Measuring the value of urban shade",
          passage: [
            "Cities often compare tree-planting programmes using the number of saplings planted. The figure is easy to collect, but an audit in Southbank found that trees planted on narrow pavements had a lower survival rate than those in wider planting beds. A district could therefore meet its planting target while making little progress towards long-term shade.",
            "The audit also questioned the use of annual canopy cover as the sole outcome measure. Two streets can have similar canopy cover yet offer different protection to pedestrians at the hottest time of day. Building orientation and the position of bus stops determine whether shade falls where people actually wait. Requiring measurements at every hour would, however, make citywide monitoring expensive.",
            "The researchers proposed keeping canopy cover as a broad indicator while checking a sample of busy routes on hot afternoons. They recommended using these checks to direct maintenance and new planting. Such a sample is inappropriate for ranking every street, they noted, but can reveal gaps that an average for the whole city conceals.",
          ],
          questions: [
            ["Why can a district meet its planting target without adding much long-term shade?", ["Some trees may fail to survive.", "The target excludes pavements.", "Shade is measured only in summer.", "Wider planting beds produce smaller trees."], 0],
            ["What can canopy cover on its own fail to show?", ["Which species the city purchased", "Where shade falls when pedestrians need it", "How many districts planted saplings", "Whether a street has a name"], 1],
            ["What trade-off underlies the researchers' proposal?", ["Sampling gives detailed local evidence while limiting monitoring costs.", "Planting fewer species makes the canopy wider.", "Measuring every street makes results harder to share.", "Ranking streets is cheaper than measuring shade."], 0],
            ["Which title best reflects the author's argument?", ["Why cities should stop measuring trees", "How bus stops increase tree survival", "Combining citywide indicators with targeted checks", "Ranking every street by annual temperature"], 2],
          ],
        },
      ],
    },
    {
      title: "Nghe hiểu",
      groups: [
        {
          title: "A community cooking class",
          audio: "cooking-class.wav",
          questions: [
            ["What time will the class start?", ["9:00", "9:15", "9:30", "10:00"], 2],
            ["Which entrance should participants use?", ["The main entrance", "The side entrance", "The kitchen delivery door", "The entrance opposite the car park"], 1],
            ["What should participants bring to take food home?", ["An apron", "A recipe", "A bag of ingredients", "A container"], 3],
            ["When should participants report a food allergy?", ["By Wednesday", "On Thursday", "On Friday", "At the class"], 0],
          ],
        },
        {
          title: "Planning a student exhibition",
          audio: "student-exhibition.wav",
          questions: [
            ["Why was the ground-floor gallery rejected?", ["It was too small.", "It was already hosting an exhibition.", "Its lights were due to be replaced.", "It had no visitor entrance."], 2],
            ["How will organisers limit crowding?", ["They will remove some displays.", "They will admit visitors in groups.", "They will extend the opening hours.", "They will issue one ticket per family."], 1],
            ["What will Maya do?", ["Book the room", "Write the welcome talk", "Guide visitors upstairs", "Check and print the captions"], 3],
            ["Who will take photographs?", ["Nina", "Maya", "Leo", "The speaker's assistant"], 0],
          ],
        },
        {
          title: "Interpreting a study of workplace learning",
          audio: "workplace-learning.wav",
          questions: [
            ["What was the original goal of the lessons?", ["To simplify the firm's jobs", "To help workers solve routine problems independently", "To reduce the number of teams", "To make the help desk easier to contact"], 1],
            ["What alternative explanation emerged in the interviews?", ["Some workers turned to colleagues for help.", "The help desk changed its opening hours.", "Employees stopped reporting mistakes.", "Managers asked staff to pause training."], 0],
            ["Why does the speaker mention the change in staffing?", ["To identify who designed the lessons", "To show the company hired better instructors", "To explain a separate change in task difficulty", "To argue that the training caused staff turnover"], 2],
            ["What will be the main evidence in the follow-up?", ["Employee opinions", "The number of lessons completed", "Help desk request totals", "Performance on comparable diagnostic tasks"], 3],
          ],
        },
      ],
    },
    { title: "Viết" },
  ];
}

export function scorePlacement(sections, answers, unavailableAudio) {
  const scores = sections.filter(({ groups }) => groups).map(({ title, groups }) => {
    const questions = groups.flatMap((group) => group.questions);
    return {
      title,
      correct: questions.filter(([prompt, , answer]) => answers[prompt] === answer).length,
      total: questions.length,
      available: groups.every(({ audio, title }) => !audio || !unavailableAudio.includes(title)),
    };
  });
  const ratios = scores.map(({ correct, total }) => correct / total);
  const average = ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length;
  const weakest = Math.min(...ratios);
  const suggestion = scores.some(({ available }) => !available)
    ? "Cần bổ sung kết quả Nghe"
    : average >= 0.8 && weakest >= 0.7
      ? "Luyện đề IELTS"
      : average >= 0.55 && weakest >= 0.4
        ? "IELTS Cơ bản"
        : "Tiếng Anh nền tảng";
  return { scores, suggestion };
}
