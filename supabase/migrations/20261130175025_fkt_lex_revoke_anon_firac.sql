-- FKT Lex #53 / PR #249: remove inherited anonymous access from the
-- structured FIRAC tables created before the public-schema default ACL hardening.
-- Keep authenticated grants intact; row access remains governed by workspace RLS.
REVOKE ALL PRIVILEGES ON TABLE
  public.juridico_factos,
  public.juridico_questoes,
  public.juridico_fontes,
  public.juridico_aplicacoes
FROM PUBLIC, anon;
