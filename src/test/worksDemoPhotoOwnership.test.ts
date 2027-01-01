// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, beforeEach, afterEach, describe, expect, it } from 'vitest';

const owner = '00000000-0000-4000-8000-000000000001';
const outsider = '00000000-0000-4000-8000-000000000002';
const workspace = '00000000-0000-4000-8000-000000000010';
const photo = `${workspace}/f7140000-0000-4000-8000-000000000001.svg`;
let db: PGlite;

describe('Fixed Works demo photo uploader ownership', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE authenticated; CREATE ROLE anon;
      CREATE SCHEMA auth; CREATE SCHEMA storage;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS
        $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE TABLE public.workspaces (id uuid PRIMARY KEY, user_id uuid, name text);
      CREATE TABLE public.workspace_modules (workspace_id uuid, module_slug text, is_active boolean);
      CREATE TABLE storage.objects (bucket_id text, name text, owner_id text);
      GRANT USAGE ON SCHEMA auth, storage TO authenticated, anon;
      GRANT SELECT ON public.workspaces, public.workspace_modules TO authenticated;
      GRANT INSERT ON storage.objects TO authenticated, anon;
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    `);
    await db.exec(readFileSync('supabase/migrations/20270101022224_142c5872-e838-48c0-aaf2-4ef474a96ee3.sql', 'utf8'));
    await db.query('INSERT INTO public.workspaces VALUES ($1,$2,$3)', [workspace, owner, 'FKT Demo Workspace']);
    await db.query('INSERT INTO public.workspace_modules VALUES ($1,$2,true)', [workspace, 'obras']);
  });
  beforeEach(async () => { await db.exec('BEGIN'); });
  afterEach(async () => { await db.exec('ROLLBACK'); });
  afterAll(async () => { await db?.close(); });

  async function upload(actor: string, uploadedOwner: string | null, name = photo, bucket = 'obras-fotos') {
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [actor]);
    await db.exec('SET LOCAL ROLE authenticated');
    return db.query('INSERT INTO storage.objects VALUES ($1,$2,$3)', [bucket, name, uploadedOwner]);
  }
  it('allows the workspace owner to upload the fixed demo photo with their ownership', async () => {
    await upload(owner, owner);
    await db.exec('RESET ROLE');
    expect((await db.query('SELECT owner_id FROM storage.objects')).rows).toEqual([{ owner_id: owner }]);
  });
  it('rejects an owner forging another uploader', async () => {
    await expect(upload(owner, outsider)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects missing ownership', async () => {
    await expect(upload(owner, null)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects another user even with their own ownership', async () => {
    await expect(upload(outsider, outsider)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects arbitrary filenames', async () => {
    await expect(upload(owner, owner, `${workspace}/other.svg`)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects a different bucket', async () => {
    await expect(upload(owner, owner, photo, 'documentos')).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects the upload when Works is inactive', async () => {
    await db.exec('UPDATE public.workspace_modules SET is_active = false');
    await expect(upload(owner, owner)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects non-demo workspaces', async () => {
    await db.exec("UPDATE public.workspaces SET name = 'Real workspace'");
    await expect(upload(owner, owner)).rejects.toMatchObject({ code: '42501' });
  });
  it('rejects anonymous uploads', async () => {
    await db.exec('SET LOCAL ROLE anon');
    await expect(db.query('INSERT INTO storage.objects VALUES ($1,$2,$3)', ['obras-fotos', photo, owner]))
      .rejects.toMatchObject({ code: '42501' });
  });
});
