interface Props { label:string; value:string; icon:React.ReactNode; change?:number; color?:string; }
const colorMap: Record<string,string> = { blue:'bg-blue-50 text-blue-600', green:'bg-green-50 text-green-600', purple:'bg-purple-50 text-purple-600', orange:'bg-orange-50 text-orange-600' };
export function MetricCard({ label, value, icon, change, color='blue' }: Props) {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3"><span className="text-xs text-gray-400 font-medium">{label}</span><div className={`w-8 h-8 rounded-xl flex items-center justify-center ${colorMap[color]}`}>{icon}</div></div>
      <div className="text-2xl font-semibold text-gray-900">{value}</div>
      {change!==undefined && <div className={`text-xs mt-1 ${change>=0?'text-green-600':'text-red-500'}`}>{change>=0?'\u2191':'\u2193'} {Math.abs(change)}% vs. gestern</div>}
    </div>
  );
}
