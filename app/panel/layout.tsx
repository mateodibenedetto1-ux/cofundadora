import { requireStaff } from '@/lib/data';
import { DEMO } from '@/lib/env';
import { signOut } from '@/lib/actions';
import { Mark } from '@/components/Mark';
import { NavLink } from '@/components/NavLink';
import { Icon } from '@/components/Icon';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MobileMenu } from '@/components/MobileMenu';

const NAV = [
  { href: '/panel', label: 'Home', icon: 'home', exact: true },
  { href: '/panel/cofundadora', label: 'Cofundadora', icon: 'spark' },
  { href: '/panel/crear', label: 'Crear contenido', icon: 'pen' },
  { href: '/panel/radar', label: 'Radar', icon: 'eye' },
  { href: '/panel/clientes', label: 'Fundadoras', icon: 'users' },
  { href: '/panel/contenido', label: 'Métricas', icon: 'chart' },
  { href: '/panel/reportes', label: 'Reportes', icon: 'doc' },
  { href: '/panel/metodo', label: 'Método', icon: 'book' },
  { href: '/panel/ajustes', label: 'Ajustes', icon: 'gear' },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const v = await requireStaff();
  return (
    <>
      {DEMO && <div className="banner">Modo demo con datos de ejemplo. Conecta Supabase para usar los datos reales.</div>}
      <div className="shell">
        <aside className="side">
          <Mark href="/panel" />
          <SideContent name={v.name} />
        </aside>
        <MobileMenu mark={<Mark href="/panel" />}>
          <SideContent name={v.name} />
        </MobileMenu>
        <main className="main">{children}</main>
      </div>
    </>
  );
}

function SideContent({ name }: { name: string }) {
  return (
    <>
      <nav aria-label="Panel">
        {NAV.map((n) => (
          <NavLink key={n.href} href={n.href} className="nav" exact={n.exact}>
            <Icon name={n.icon} /> {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="row side-foot">
        <span className="small grow muted">{name}</span>
        <ThemeToggle />
        {!DEMO && (
          <form action={signOut}>
            <button className="btn ghost sm" aria-label="Salir"><Icon name="out" /></button>
          </form>
        )}
      </div>
    </>
  );
}
