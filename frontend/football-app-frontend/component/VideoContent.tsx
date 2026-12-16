export default function VideoContent() {
  return <div className="grid gap-3 sm:grid-cols-2">
    {[
      ['Premier League', 'https://www.premierleague.com/en/video'],
      ['UEFA Champions League', 'https://www.uefa.com/uefachampionsleague/video/'],
    ].map(([title, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"
      className="rounded-xl bg-slate-900 p-6 text-white hover:bg-slate-700">
      <span className="text-sm text-emerald-300">Official highlights ↗</span>
      <h2 className="mt-2 text-xl font-bold">{title}</h2>
    </a>)}
  </div>
}
