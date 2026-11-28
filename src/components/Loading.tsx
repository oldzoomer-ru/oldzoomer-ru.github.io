interface LoadingProps {
  message?: string;
}

export default function Loading({ message = 'Loading GitHub data...' }: Readonly<LoadingProps>) {
  return (
    <div className="loading">
      {message}
    </div>
  );
}
