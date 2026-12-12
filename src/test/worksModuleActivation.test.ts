// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';

const workspace = '00000000-0000-0000-0000-000000000010';
const otherWorkspace = '00000000-0000-0000-0000-000000000020';
const users = { owner: 1, demoAdminEditor: 2, editor: 3, viewer: 4, outsider: 5, globalAdmin: 7 };
const userId = (suffix: number) => `00000000-0000-0000-0000-${String(suffix).padStart(12, '0')}`;
let db: PGlite;
const sqlFile = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

async function signIn(suffix: number) {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId(suffix)]);
  await db.exec('SET LOCAL ROLE authenticated');
}

describe('Works server-side activation (isolated PostgreSQL, no production fixtures)', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(sqlFile('supabase/fixtures/works_module_activation.sql'));
    await db.exec(sqlFile('supabase/migrations/20261206131021_052d6458-6cd1-4fec-b5a4-5d7c2b472711.sql'));
    await db.exec(sqlFile('supabase/migrations/20261206140000_fix_workspace_module_selection_without_update_privilege.sql'));
    await db.exec(sqlFile('supabase/migrations/20261207140000_unify_global_module_activation.sql'));
    await db.exec(sqlFile('supabase/migrations/20261211180000_separate_module_preference_from_activation.sql'));
    await db.exec(`CREATE POLICY workspace_modules_insert_owner ON public.workspace_modules
      FOR INSERT TO authenticated WITH CHECK (
        private.workspace_can_write(workspace_id)
        AND private.can_manage_workspace_module(workspace_id, module_slug));`);
  }, 30000);
  beforeEach(async () => { await db.exec('BEGIN'); });
  afterEach(async () => { await db.exec('ROLLBACK'); });
  afterAll(async () => { await db?.close(); });

  for (const [role, suffix] of Object.entries(users).filter(([role]) => role !== 'globalAdmin')) {
    if (role === 'outsider') {
      it(`${role} cannot select a module in another workspace`, async () => {
        await signIn(suffix);
        await expect(db.query('SELECT public.select_workspace_module($1, $2)', [workspace, 'obras']))
          .rejects.toMatchObject({ code: '42501' });
      });
    } else {
      it(`${role} can save an inactive Works preference without activating it`, async () => {
        await signIn(suffix);
        await db.query('SELECT public.select_workspace_module($1, $2)', [workspace, 'obras']);
        await db.exec('RESET ROLE');
        const preference = await db.query('SELECT active_module_slug FROM public.user_workspace_preferences WHERE workspace_id = $1 AND user_id = $2', [workspace, userId(suffix)]);
        expect(preference.rows).toEqual([{ active_module_slug: 'obras' }]);
        const activation = await db.query("SELECT is_active FROM public.workspace_modules WHERE workspace_id = $1 AND module_slug = 'obras'", [workspace]);
        expect(activation.rows).toEqual([{ is_active: false }]);
      });
    }
    it(`${role} cannot insert Works directly`, async () => {
      await signIn(suffix);
      await expect(db.query('INSERT INTO public.workspace_modules (workspace_id, module_slug) VALUES ($1, $2)', [workspace, 'obras']))
        .rejects.toMatchObject({ code: '42501' });
    });
    it(`${role} cannot invoke administrative activation`, async () => {
      await signIn(suffix);
      await expect(db.query('SELECT private.fkt_global_admin_activate_module($1, $2, $3)', [workspace, 'obras', 'Piloto autorizado']))
        .rejects.toMatchObject({ code: '42501' });
    });
  }

  for (const [role, suffix] of Object.entries(users).filter(([role]) => !['globalAdmin', 'outsider'].includes(role))) {
    it(`${role} can select already-active Works without UPDATE privileges`, async () => {
      await db.query("UPDATE public.workspace_modules SET is_active = true WHERE workspace_id = $1 AND module_slug = 'obras'", [workspace]);
      await signIn(suffix);
      await db.query('SELECT public.select_workspace_module($1, $2)', [workspace, 'obras']);
      const result = await db.query('SELECT active_module_slug FROM public.user_workspace_preferences WHERE workspace_id = $1 AND user_id = $2', [workspace, userId(suffix)]);
      expect(result.rows).toEqual([{ active_module_slug: 'obras' }]);
    });
  }

  it('selection cannot cross workspace boundaries', async () => {
    await signIn(users.owner);
    await expect(db.query('SELECT public.select_workspace_module($1, $2)', [otherWorkspace, 'core']))
      .rejects.toMatchObject({ code: '42501' });
  });
  it('retired Dev cannot be saved as a module preference', async () => {
    await signIn(users.owner);
    await expect(db.query('SELECT public.select_workspace_module($1, $2)', [workspace, 'dev']))
      .rejects.toMatchObject({ code: '22023' });
  });
  it('anonymous callers cannot select a module', async () => {
    await db.exec('SET LOCAL ROLE anon');
    await expect(db.query('SELECT public.select_workspace_module($1, $2)', [workspace, 'core']))
      .rejects.toMatchObject({ code: '42501' });
  });
  it('Core can still be selected without activating Works', async () => {
    await signIn(users.owner);
    await db.query('SELECT public.select_workspace_module($1, $2)', [workspace, 'core']);
    const result = await db.query("SELECT is_active FROM public.workspace_modules WHERE workspace_id = $1 AND module_slug = 'obras'", [workspace]);
    expect(result.rows).toEqual([{ is_active: false }]);
  });
  it('free Core insertion remains allowed for the workspace owner', async () => {
    await db.query("DELETE FROM public.workspace_modules WHERE workspace_id = $1 AND module_slug = 'core'", [workspace]);
    await signIn(users.owner);
    await db.query('INSERT INTO public.workspace_modules (workspace_id, module_slug) VALUES ($1, $2)', [workspace, 'core']);
    const result = await db.query("SELECT is_active FROM public.workspace_modules WHERE workspace_id = $1 AND module_slug = 'core'", [workspace]);
    expect(result.rows).toEqual([{ is_active: true }]);
  });
  for (const moduleSlug of ['obras', 'inspect', 'perito', 'juridico', 'canil']) {
    it(`Global Admin activates ${moduleSlug} without a mandatory note, using the same audited flow`, async () => {
      await signIn(users.globalAdmin);
      await db.query('SELECT private.fkt_global_admin_activate_module($1, $2, $3)', [workspace, moduleSlug, null]);
      await db.exec('RESET ROLE');
      const audit = await db.query('SELECT actor_user_id, note, module_slug, action, created_at IS NOT NULL AS dated FROM public.fkt_global_admin_module_audit');
      expect(audit.rows).toEqual([{ actor_user_id: userId(users.globalAdmin), note: null, module_slug: moduleSlug, action: 'activated', dated: true }]);
      const modules = await db.query('SELECT is_active, activated_by FROM public.workspace_modules WHERE workspace_id = $1 AND module_slug = $2', [workspace, moduleSlug]);
      expect(modules.rows).toEqual([{ is_active: true, activated_by: userId(users.globalAdmin) }]);
      const onboarding = await db.query('SELECT module_slug, status FROM public.workspace_module_onboarding WHERE workspace_id = $1', [workspace]);
      expect(onboarding.rows).toEqual([{ module_slug: moduleSlug, status: 'in_progress' }]);
    });
  }
  it('Global Admin activation stores an optional note when supplied', async () => {
    await signIn(users.globalAdmin);
    await db.query('SELECT private.fkt_global_admin_activate_module($1, $2, $3)', [workspace, 'obras', ' Piloto autorizado ']);
    await db.exec('RESET ROLE');
    const audit = await db.query('SELECT note FROM public.fkt_global_admin_module_audit');
    expect(audit.rows).toEqual([{ note: 'Piloto autorizado' }]);
  });
  it('owners cannot reactivate Works by direct update', async () => {
    await signIn(users.owner);
    await expect(db.query("UPDATE public.workspace_modules SET is_active = true WHERE workspace_id = $1 AND module_slug = 'obras'", [workspace]))
      .rejects.toMatchObject({ code: '42501' });
  });
});