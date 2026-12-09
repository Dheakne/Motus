import SessionsTab from './content/SessionsTab';

export default function Content() {
  return (
    <section>
      <div className="toolbar">
        <h2 className="page-title" style={{ margin: 0 }}>
          Sessões de áudio
        </h2>
      </div>

      <SessionsTab />
    </section>
  );
}
