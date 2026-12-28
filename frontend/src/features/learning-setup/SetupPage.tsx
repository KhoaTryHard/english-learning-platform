import { Navigate, useSearchParams } from 'react-router-dom';

// Bookmarks from before enrollment moved to the course cards.
export function SetupPage() {
  const [params] = useSearchParams();
  const id = params.get('courseId');
  return <Navigate replace to={id ? `/courses/${encodeURIComponent(id)}` : '/courses'} />;
}
