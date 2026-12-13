import { useParams } from 'react-router';

export function RoomPage() {
  const { code } = useParams();
  return <main className="p-6">Masa: {code}</main>;
}
