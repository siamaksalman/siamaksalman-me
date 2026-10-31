ALTER TABLE posts ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (setweight(to_tsvector('english', coalesce(title,'')), 'A') || setweight(to_tsvector('english', coalesce(excerpt,'')), 'B') || setweight(to_tsvector('english', coalesce(content,'')), 'C')) STORED;

CREATE INDEX IF NOT EXISTS posts_search_vector_idx ON posts USING GIN (search_vector);

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL,
  url text NOT NULL,
  image_url text,
  repo_url text,
  sort_order integer NOT NULL DEFAULT 0,
  published boolean NOT NULL DEFAULT false,
  seo_title text,
  seo_description text,
  seo_keywords text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projects_published_order_idx ON projects (published, sort_order, created_at DESC);
