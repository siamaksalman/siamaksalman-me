CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Add post_translations table
CREATE TABLE IF NOT EXISTS post_translations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT,
  slug TEXT NOT NULL,
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id, language_code)
);

CREATE INDEX IF NOT EXISTS post_translations_post_id_idx ON post_translations (post_id);
CREATE INDEX IF NOT EXISTS post_translations_language_idx ON post_translations (language_code);
CREATE INDEX IF NOT EXISTS post_translations_slug_idx ON post_translations (slug);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_post_translations_updated_at ON post_translations;
CREATE TRIGGER update_post_translations_updated_at
    BEFORE UPDATE ON post_translations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
