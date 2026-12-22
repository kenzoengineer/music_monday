interface PaneProps {
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
}

const Pane = ({ title, description, children, className }: PaneProps) => {
  return (
    <div
      className={`border-zinc-700 border-4 rounded-lg px-6 py-4 ${className ?? ""}`}
    >
      <h2 className="text-4xl font-bold">{title}</h2>
      <h3 className="text-sm italic text-zinc-400 mb-4">{description}</h3>
      {children}
    </div>
  );
};

export default Pane;
