-- Adds SEO fields to the base (English) posts table.
-- Translations already carry the same columns in post_translations.
ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS seo_keywords TEXT[],
  ADD COLUMN IF NOT EXISTS faq_suggestions JSONB;
