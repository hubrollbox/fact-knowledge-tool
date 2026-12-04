import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-border bg-background px-4 py-4 md:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <p className="italic tracking-wide">Scientia potentia est</p>
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2" aria-label="Navegação institucional">
          <Link to="/precos" className="hover:text-foreground transition-colors">Preços e utilização</Link>
          <a href="mailto:brunomiguelpinto@icloud.com" className="hover:text-foreground transition-colors">Contacto comercial</a>
          <Link to="/seguranca" className="hover:text-foreground transition-colors">Segurança</Link>
          <Link to="/certificacoes" className="hover:text-foreground transition-colors">Certificações</Link>
          <Link to="/conformidade" className="hover:text-foreground transition-colors">Conformidade</Link>
          <Link to="/termos" className="hover:text-foreground transition-colors">
            Termos e Condições
          </Link>
          <Link to="/privacidade" className="hover:text-foreground transition-colors">
            Política de Privacidade
          </Link>
          <Link to="/licenca" className="hover:text-foreground transition-colors">
            Licença
          </Link>
          <Link to="/ajuda-suporte" className="hover:text-foreground transition-colors">
            Ajuda e Suporte
          </Link>
        </nav>
      </div>
    </footer>
  );
}
