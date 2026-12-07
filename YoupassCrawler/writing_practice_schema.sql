CREATE TABLE IF NOT EXISTS writing_prompt_sources (
    writing_id integer PRIMARY KEY REFERENCES writings(id) ON DELETE CASCADE,
    source_quiz_id integer NOT NULL UNIQUE,
    visual_notes text
);

CREATE TABLE IF NOT EXISTS writing_practice_attempts (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    writing_id integer REFERENCES writings(id) ON DELETE SET NULL,
    task_type text NOT NULL CHECK (task_type IN ('Task 1', 'Task 2')),
    title text NOT NULL,
    prompt text NOT NULL,
    image_url text,
    essay text NOT NULL,
    word_count integer NOT NULL CHECK (word_count > 0),
    status text NOT NULL CHECK (status IN ('grading', 'graded', 'failed')),
    result jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS writing_practice_attempts_user_created_idx
    ON writing_practice_attempts(user_id, created_at DESC);

