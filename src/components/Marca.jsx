import logo from '../assets/logo-conectus.png';

export function LogoMarca({ className = 'brand__mark' }) {
  return <img src={logo} alt="" aria-hidden="true" className={className} />;
}

export function AuthLogo({ legenda = 'Unindo vidas em Cristo' }) {
  return (
    <div className="auth-logo">
      <LogoMarca className="auth-logo__mark" />
      <div>
        <div className="brand__name">CONECTUS</div>
        <div className="brand__tagline">{legenda}</div>
      </div>
    </div>
  );
}
