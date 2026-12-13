import { useParams } from 'react-router';

export function StagePage() {
  const { code } = useParams();
  return <main className="p-6">Kıraathane TV — Masa: {code}</main>;
}
