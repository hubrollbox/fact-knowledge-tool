import { Link } from 'react-router-dom';
import packageJson from '../../../package.json';

export function Footer() {
  return (
    <footer className="border-t border-border bg-background px-4 py-4 md:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 text-xs text-muted-foreground">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} FKT. Todos os direitos reservados. <span className="ml-2">Versão {packageJson.version}</span>
          </p>
          <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2" aria-label="Navegação institucional">
            <Link to="/ajuda-suporte" className="hover:text-foreground transition-colors">Ajuda e Suporte</Link>
            <Link to="/contacto" className="hover:text-foreground transition-colors">Contacto</Link>
            <Link to="/seguranca" className="hover:text-foreground transition-colors">Segurança</Link>
            <Link to="/termos" className="hover:text-foreground transition-colors">
              Termos e Condições
            </Link>
            <Link to="/privacidade" className="hover:text-foreground transition-colors">
              Política de Privacidade
            </Link>
            <Link to="/licenca" className="hover:text-foreground transition-colors">
              Licença
            </Link>
          </nav>
        </div>
        <p className="text-center italic tracking-wide">Scientia potentia est</p>
      </div>
    </footer>
  );
}
