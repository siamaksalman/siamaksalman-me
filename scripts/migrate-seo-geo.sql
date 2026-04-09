-- SEO/GEO Optimization Migration
-- Renames language_code to locale_code, migrates values to IETF format, adds faq_suggestions

BEGIN;

-- 1. Rename column and extend length
ALTER TABLE post_translations RENAME COLUMN language_code TO locale_code;
ALTER TABLE post_translations ALTER COLUMN locale_code TYPE VARCHAR(10);

-- 2. Migrate short codes to full IETF locale codes
UPDATE post_translations SET locale_code = CASE locale_code
  WHEN 'es' THEN 'es-ES'
  WHEN 'fr' THEN 'fr-FR'
  WHEN 'de' THEN 'de-DE'
  WHEN 'it' THEN 'it-IT'
  WHEN 'pt' THEN 'pt-BR'
  WHEN 'ar' THEN 'ar-SA'
  WHEN 'zh' THEN 'zh-CN'
  WHEN 'ja' THEN 'ja-JP'
  WHEN 'ko' THEN 'ko-KR'
  ELSE locale_code
END;

-- 3. Add faq_suggestions column
ALTER TABLE post_translations
  ADD COLUMN IF NOT EXISTS faq_suggestions JSONB;

COMMIT;
