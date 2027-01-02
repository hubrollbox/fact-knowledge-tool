import { describe, expect, it } from 'vitest';
import { modelosAnaliseJuridica, obterModeloAnaliseJuridica } from './analysisTemplates';

describe('modelos de análise jurídica', () => {
  it('provides distinct reusable structures across general, contractual, civil, penal, labour and administrative contexts', () => {
    expect(modelosAnaliseJuridica.map(modelo => modelo.id)).toEqual([
      'firac-geral',
      'contratual',
      'responsabilidade-civil',
      'penal',
      'laboral',
      'administrativo',
    ]);
  });

  it('provides all FIRAC working fields without pre-filled legal conclusions', () => {
    for (const modelo of modelosAnaliseJuridica) {
      expect(modelo.raciocinio).toContain('RESULTADO PROVISÓRIO');
      expect(modelo.argumentosFavoraveis.length).toBeGreaterThan(0);
      expect(modelo.argumentosContrarios.length).toBeGreaterThan(0);
      expect(modelo.pressupostos.length).toBeGreaterThan(0);
      expect(modelo.lacunas.length).toBeGreaterThan(0);
    }
  });

  it('returns null for an unknown template', () => {
    expect(obterModeloAnaliseJuridica('inexistente')).toBeNull();
  });
});
