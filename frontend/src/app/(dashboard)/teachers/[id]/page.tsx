export default function TeacherDetailPage({ params }: { params: { id: string } }) {
  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Teacher Detail</h2>
      <p className="text-gray-500">Teacher ID: {params.id}</p>
    </div>
  );
}
