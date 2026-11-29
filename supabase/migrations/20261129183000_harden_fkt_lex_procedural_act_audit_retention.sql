-- Preserve the audit trail: a process with procedural-act history cannot be deleted.
ALTER TABLE public.juridico_actos_processuais_eventos
  DROP CONSTRAINT juridico_actos_eventos_process_workspace_fk,
  ADD CONSTRAINT juridico_actos_eventos_process_workspace_fk
    FOREIGN KEY (processo_id, workspace_id)
    REFERENCES public.juridico_processos(id, workspace_id) ON DELETE RESTRICT;