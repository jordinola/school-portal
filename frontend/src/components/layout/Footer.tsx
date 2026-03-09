export default function Footer() {
  return (
    <footer className="h-12 bg-bg-surface border-t border-border flex items-center justify-center px-6">
      <p className="text-xs text-text-muted">
        &copy; {new Date().getFullYear()} School Portal. All rights reserved.
      </p>
    </footer>
  );
}
