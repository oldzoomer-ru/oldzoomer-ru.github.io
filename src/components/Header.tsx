import './Header.css';

interface HeaderProps {
  fullName: string;
}

export default function Header({ fullName }: Readonly<HeaderProps>) {
  return (
    <header className="adwaita-header-bar">
      <h1 className="adwaita-window-title">{fullName}</h1>
    </header>
  );
}
