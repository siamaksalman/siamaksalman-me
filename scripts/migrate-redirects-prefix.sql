-- Adds prefix matching to redirects and turns the former built-in locale short-code
-- aliases (/zh -> /zh-CN, ...) into ordinary admin-editable rows. Idempotent.
-- Meant to be run ONCE: re-running it re-enables prefix matching on these 9 rows (the WHERE
-- only avoids touching updated_at on no-op reruns).
-- On conflict only match_prefix is touched, so admin edits to destination/enabled survive.
ALTER TABLE redirects ADD COLUMN IF NOT EXISTS match_prefix BOOLEAN NOT NULL DEFAULT false;

INSERT INTO redirects (source_path, destination, permanent, enabled, match_prefix) VALUES
  ('/es', '/es-ES', true, true, true),
  ('/fr', '/fr-FR', true, true, true),
  ('/de', '/de-DE', true, true, true),
  ('/it', '/it-IT', true, true, true),
  ('/pt', '/pt-BR', true, true, true),
  ('/ar', '/ar-SA', true, true, true),
  ('/zh', '/zh-CN', true, true, true),
  ('/ja', '/ja-JP', true, true, true),
  ('/ko', '/ko-KR', true, true, true)
ON CONFLICT (source_path) DO UPDATE SET match_prefix = true WHERE redirects.match_prefix = false;
