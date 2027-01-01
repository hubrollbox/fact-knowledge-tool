// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
let db: PGlite;
const patch = () => {
  const dir = 'supabase/migrations';
  const file = readdirSync(dir).find(f => readFileSync(`${dir}/${f}`, 'utf8').includes('-- Selected security fix: factual_record_integrity_v1'));
  if (!file) throw new Error('Factual integrity migration missing from the repository');
  return readFileSync(`${dir}/${file}`, 'utf8');
};

describe('Factual record integrity — real PostgreSQL roles and direct writes', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE authenticated; CREATE ROLE anon; CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      GRANT USAGE ON SCHEMA auth TO authenticated, anon;
      CREATE TABLE dossiers (id uuid PRIMARY KEY, user_id uuid);
      CREATE TABLE issues (id uuid PRIMARY KEY, dossier_id uuid REFERENCES dossiers);
      CREATE TABLE rules (id uuid PRIMARY KEY, dossier_id uuid REFERENCES dossiers);
      CREATE TABLE factos (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), dossier_id uuid REFERENCES dossiers, descricao text, data_facto date, created_at timestamptz DEFAULT now());
      CREATE TABLE applications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), dossier_id uuid REFERENCES dossiers, issue_id uuid REFERENCES issues, rule_id uuid REFERENCES rules, argumento text, tipo text DEFAULT 'pro');
      CREATE TABLE application_factos (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id uuid REFERENCES applications, facto_id uuid REFERENCES factos);
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
      ALTER TABLE dossiers ENABLE ROW LEVEL SECURITY;
      CREATE POLICY own ON dossiers FOR ALL TO authenticated USING (user_id = auth.uid());
      ALTER TABLE issues ENABLE ROW LEVEL SECURITY; ALTER TABLE rules ENABLE ROW LEVEL SECURITY;
      ALTER TABLE factos ENABLE ROW LEVEL SECURITY; ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
      ALTER TABLE application_factos ENABLE ROW LEVEL SECURITY;
      CREATE POLICY via_dossier ON issues FOR ALL TO authenticated USING (dossier_id IN (SELECT id FROM dossiers WHERE user_id = auth.uid()));
      CREATE POLICY via_dossier ON rules FOR ALL TO authenticated USING (dossier_id IN (SELECT id FROM dossiers WHERE user_id = auth.uid()));
      CREATE POLICY via_dossier ON factos FOR ALL TO authenticated USING (dossier_id IN (SELECT id FROM dossiers WHERE user_id = auth.uid()));
      CREATE POLICY via_dossier ON applications FOR ALL TO authenticated USING (dossier_id IN (SELECT id FROM dossiers WHERE user_id = auth.uid()));
      CREATE POLICY via_application ON application_factos FOR ALL TO authenticated USING (application_id IN (SELECT a.id FROM applications a JOIN dossiers d ON d.id = a.dossier_id WHERE d.user_id = auth.uid()));
      INSERT INTO dossiers VALUES ('${id(10)}','${id(1)}'), ('${id(20)}','${id(2)}'), ('${id(30)}','${id(1)}');
      INSERT INTO issues VALUES ('${id(11)}','${id(10)}'), ('${id(21)}','${id(20)}'), ('${id(31)}','${id(30)}');
      INSERT INTO rules VALUES ('${id(12)}','${id(10)}'), ('${id(22)}','${id(20)}'), ('${id(32)}','${id(30)}');
      INSERT INTO factos (id,dossier_id,descricao,created_at) VALUES ('${id(13)}','${id(10)}','Own','2020-01-01'), ('${id(23)}','${id(20)}','Other','2020-01-01'), ('${id(33)}','${id(30)}','Second own','2020-01-01');
      INSERT INTO applications (id,dossier_id,issue_id,rule_id) VALUES ('${id(14)}','${id(10)}','${id(11)}','${id(12)}'), ('${id(24)}','${id(20)}','${id(21)}','${id(22)}');
      INSERT INTO application_factos VALUES ('${id(15)}','${id(14)}','${id(13)}');
    `);
    await db.exec(patch());
  }, 30000);
  beforeEach(async () => {
    await db.exec(`BEGIN; SELECT set_config('request.jwt.claim.sub','${id(1)}',true); SET LOCAL ROLE authenticated;`);
  });
  afterEach(async () => { await db.exec('ROLLBACK'); });
  afterAll(async () => { await db?.close(); });

  for (const date of ['1900-01-01', '2100-01-01']) {
    it(`ignores a caller-supplied registration timestamp on insert (${date})`, async () => {
      const result = await db.query<{ valid: boolean }>(`INSERT INTO factos (dossier_id,created_at) VALUES ('${id(10)}','${date}') RETURNING abs(extract(epoch FROM created_at - statement_timestamp())) < 1 AS valid`);
      expect(result.rows).toEqual([{ valid: true }]);
    });
    it(`preserves historical registration time on update (${date})`, async () => {
      const result = await db.query(`UPDATE factos SET created_at='${date}',descricao='Edited' WHERE id='${id(13)}' RETURNING created_at='2020-01-01'::timestamptz AS preserved, descricao`);
      expect(result.rows).toEqual([{ preserved: true, descricao: 'Edited' }]);
    });
  }
  it('keeps event dates editable, distinct from registration dates', async () => {
    const result = await db.query(`UPDATE factos SET data_facto='2019-02-03' WHERE id='${id(13)}' RETURNING data_facto='2019-02-03'::date AS valid`);
    expect(result.rows).toEqual([{ valid: true }]);
  });
  for (const [column, foreign, otherOwn] of [['issue_id',21,31], ['rule_id',22,32]] as const) {
    for (const target of [foreign, otherOwn]) {
      it(`blocks cross-dossier ${column} on direct insert (${target})`, async () => {
        await expect(db.exec(`INSERT INTO applications(dossier_id,${column}) VALUES ('${id(10)}','${id(target)}')`)).rejects.toMatchObject({ code: '23514' });
      });
      it(`blocks cross-dossier ${column} on direct update (${target})`, async () => {
        await expect(db.exec(`UPDATE applications SET ${column}='${id(target)}' WHERE id='${id(14)}'`)).rejects.toMatchObject({ code: '23514' });
      });
    }
  }
  for (const target of [23,33]) {
    it(`blocks cross-dossier facts on direct insert (${target})`, async () => {
      await expect(db.exec(`INSERT INTO application_factos(application_id,facto_id) VALUES ('${id(14)}','${id(target)}')`)).rejects.toMatchObject({ code: '23514' });
    });
    it(`blocks cross-dossier facts on direct update (${target})`, async () => {
      await expect(db.exec(`UPDATE application_factos SET facto_id='${id(target)}' WHERE id='${id(15)}'`)).rejects.toMatchObject({ code: '23514' });
    });
  }
  it('preserves valid application creation with linked facts through the existing RPC', async () => {
    await db.exec('RESET ROLE');
    const original = readFileSync('supabase/migrations/20261202130000_harden_four_security_findings.sql','utf8');
    await db.exec(original.slice(original.indexOf('CREATE OR REPLACE FUNCTION public.create_application_with_factos'), original.indexOf('-- VAT definitions')));
    await db.exec('SET LOCAL ROLE authenticated');
    const result = await db.query<{ app: string }>(`SELECT create_application_with_factos('${id(10)}','${id(11)}','${id(12)}','Valid','pro',ARRAY['${id(13)}'::uuid]) AS app`);
    const links = await db.query('SELECT facto_id FROM application_factos WHERE application_id=$1',[result.rows[0].app]);
    expect(links.rows).toEqual([{ facto_id:id(13) }]);
  });
  it('prevents reassignment of an application while linked facts remain in its original dossier', async () => {
    await expect(db.exec(`UPDATE applications SET dossier_id='${id(30)}',issue_id='${id(31)}',rule_id='${id(32)}' WHERE id='${id(14)}'`)).rejects.toMatchObject({ code:'23514' });
  });
  it('ownership remains mandatory even if another permissive policy admits the row', async () => {
    await db.exec(`RESET ROLE; CREATE POLICY broad_test ON applications FOR ALL TO authenticated USING (true) WITH CHECK (true); SET LOCAL ROLE authenticated;`);
    await expect(db.exec(`INSERT INTO applications(dossier_id,issue_id,rule_id) VALUES ('${id(20)}','${id(21)}','${id(22)}')`)).rejects.toMatchObject({ code:'42501' });
  });
  it('link ownership remains mandatory with another permissive policy', async () => {
    await db.exec(`RESET ROLE; CREATE POLICY broad_test ON application_factos FOR ALL TO authenticated USING (true) WITH CHECK (true); SET LOCAL ROLE authenticated;`);
    await expect(db.exec(`INSERT INTO application_factos(application_id,facto_id) VALUES ('${id(24)}','${id(23)}')`)).rejects.toMatchObject({ code:'42501' });
  });
  it('anonymous direct writes remain denied', async () => {
    await db.exec('SET LOCAL ROLE anon');
    await expect(db.exec(`INSERT INTO applications(dossier_id) VALUES ('${id(10)}')`)).rejects.toMatchObject({ code:'42501' });
  });
});
