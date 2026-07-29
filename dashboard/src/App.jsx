import React, { useState, useEffect, useCallback } from "react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, CartesianGrid,
} from "recharts";

const SERVICES = [
  { id: "order-service", name: "Order", port: 8081, icon: "🛒", sla: { latency: 200, error: 0.5, avail: 99.5 } },
  { id: "payment-service", name: "Payment", port: 8082, icon: "💳", sla: { latency: 200, error: 0.5, avail: 99.5 } },
  { id: "inventory-service", name: "Inventory", port: 8083, icon: "📦", sla: { latency: 150, error: 0.1, avail: 99.9 } },
  { id: "shipping-service", name: "Shipping", port: 8084, icon: "🚚", sla: { latency: 300, error: 1.0, avail: 99.0 } },
  { id: "notification-service", name: "Notification", port: 8085, icon: "🔔", sla: { latency: 1000, error: 5.0, avail: 95.0 } },
];
const PROXY = { 8081: "order", 8082: "payment", 8083: "inventory", 8084: "shipping", 8085: "notification" };

export default function App() {
  const [serviceHealth, setServiceHealth] = useState({});
  const [aiStatus, setAiStatus] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [metricsHistory, setMetricsHistory] = useState([]);
  const [anomalyHistory, setAnomalyHistory] = useState([]);
  const [tab, setTab] = useState("overview");

  const fetchData = useCallback(async () => {
    const health = {};
    for (const svc of SERVICES) {
      try {
        const res = await fetch(`/svc/${PROXY[svc.port]}/actuator/health`, { signal: AbortSignal.timeout(3000) });
        const data = await res.json();
        health[svc.id] = { status: data.status, up: data.status === "UP" };
      } catch { health[svc.id] = { status: "DOWN", up: false }; }
    }
    setServiceHealth(health);
    try {
      const res = await fetch(`/ai/status`, { signal: AbortSignal.timeout(3000) });
      const data = await res.json();
      setAiStatus(data);
      const time = new Date().toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setMetricsHistory(prev => [...prev.slice(-29), { time, value: data.metrics_received || 0 }]);
      setAnomalyHistory(prev => [...prev.slice(-29), { time, value: data.anomalies_detected || 0 }]);
    } catch { setAiStatus(null); }
    setLastUpdate(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => { fetchData(); const id = setInterval(fetchData, 5000); return () => clearInterval(id); }, [fetchData]);

  const upCount = Object.values(serviceHealth).filter(s => s.up).length;
  const isTrained = aiStatus?.trained || false;
  const totalMetrics = aiStatus?.metrics_received || 0;
  const totalAnomalies = aiStatus?.anomalies_detected || 0;
  const navItems = [
    { id: "overview", label: "Overview", icon: "⬡" },
    { id: "services", label: "Services", icon: "◉" },
    { id: "analytics", label: "Analytics", icon: "◈" },
    { id: "blockchain", label: "Blockchain", icon: "⛓" },
  ];

  return (
    <div className="flex h-screen bg-[#09090b] text-zinc-100 font-[Inter,system-ui,sans-serif]">
      <aside className="w-56 border-r border-zinc-800/60 flex flex-col fixed top-0 left-0 bottom-0 bg-[#09090b]">
        <div className="p-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-sm font-bold">⚡</div>
          <div><div className="text-sm font-bold tracking-tight">AdaptiveSLA</div><div className="text-[10px] text-zinc-500">MAPE-K Engine v1.0</div></div>
        </div>
        <nav className="flex-1 px-3 mt-4 space-y-0.5">
          {navItems.map(item => (
            <button key={item.id} onClick={() => setTab(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 ${tab === item.id ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"}`}>
              <span className="text-base">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="px-5 py-4 border-t border-zinc-800/60"><div className="text-[10px] text-zinc-600 leading-relaxed">MSc Dissertation<br/>University of Limerick<br/>© 2026</div></div>
      </aside>

      <main className="flex-1 ml-56 overflow-auto">
        <header className="sticky top-0 z-10 backdrop-blur-xl bg-[#09090b]/80 border-b border-zinc-800/60 px-7 py-4 flex items-center justify-between">
          <div><h1 className="text-lg font-bold tracking-tight">{navItems.find(n=>n.id===tab)?.label}</h1><p className="text-xs text-zinc-500 mt-0.5">Self-Adaptive Microservice Orchestration</p></div>
          <div className="flex items-center gap-4">
            <span className={`text-[11px] font-semibold px-3 py-1.5 rounded-md border ${isTrained?"bg-emerald-500/10 text-emerald-400 border-emerald-500/20":"bg-amber-500/10 text-amber-400 border-amber-500/20"}`}>{isTrained ? "AI ACTIVE" : "AI TRAINING"}</span>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span></span>
              <span className="text-xs text-zinc-500">{lastUpdate}</span>
            </div>
          </div>
        </header>
        <div className="p-7 space-y-5">
          {tab === "overview" && <Overview {...{upCount,isTrained,totalMetrics,totalAnomalies,metricsHistory,anomalyHistory,serviceHealth,aiStatus}} />}
          {tab === "services" && <Services {...{serviceHealth,aiStatus}} />}
          {tab === "analytics" && <Analytics {...{aiStatus,metricsHistory,anomalyHistory,totalMetrics,totalAnomalies}} />}
          {tab === "blockchain" && <Blockchain />}
        </div>
      </main>
    </div>
  );
}

function Overview({ upCount, isTrained, totalMetrics, totalAnomalies, metricsHistory, anomalyHistory }) {
  const healthPct = Math.round((upCount / 5) * 100);
  const pieData = [{ name: "Up", value: upCount }, { name: "Down", value: 5 - upCount }];
  return (<>
    <div className="grid grid-cols-4 gap-4">
      <Kpi label="System Health" value={`${healthPct}%`} sub={`${upCount}/5 online`} color="text-emerald-400" />
      <Kpi label="AI Model" value={isTrained?"Active":"Training"} sub="IF + LSTM-AE" color={isTrained?"text-violet-400":"text-amber-400"} />
      <Kpi label="Metrics Ingested" value={fmt(totalMetrics)} sub="Kafka streams" color="text-blue-400" />
      <Kpi label="Anomalies" value={totalAnomalies} sub="Detected" color={totalAnomalies>0?"text-red-400":"text-emerald-400"} />
    </div>
    <div className="grid grid-cols-5 gap-4">
      <div className="col-span-3"><Panel title="Metrics Throughput" sub="Real-time ingestion rate"><div className="h-56 mt-2"><ResponsiveContainer width="100%" height="100%"><AreaChart data={metricsHistory}><defs><linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3}/><stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#ffffff08"/><XAxis dataKey="time" tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false} width={40}/><Tooltip contentStyle={{background:"#18181b",border:"1px solid #27272a",borderRadius:8,fontSize:12,boxShadow:"0 8px 32px #00000066"}} /><Area type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} fill="url(#gB)" name="Metrics" dot={false} activeDot={{r:4,strokeWidth:0}}/></AreaChart></ResponsiveContainer></div></Panel></div>
      <div className="col-span-2"><Panel title="Health Score"><div className="flex items-center justify-center h-56"><PieChart width={200} height={200}><Pie data={pieData} cx={100} cy={100} innerRadius={60} outerRadius={82} paddingAngle={4} dataKey="value" strokeWidth={0}><Cell fill="#22c55e"/><Cell fill="#27272a"/></Pie><text x={100} y={95} textAnchor="middle" fill="#fafafa" fontSize={32} fontWeight={800}>{healthPct}%</text><text x={100} y={115} textAnchor="middle" fill="#71717a" fontSize={11}>Uptime</text><Tooltip contentStyle={{background:"#18181b",border:"1px solid #27272a",borderRadius:8,fontSize:12}}/></PieChart></div></Panel></div>
    </div>
    <Panel title="MAPE-K Pipeline" sub="Closed-loop self-adaptive feedback system">
      <div className="flex items-center justify-between py-6 px-4">
        {[{l:"M",name:"Monitor",sub:`${fmt(totalMetrics)} events`,c:"from-blue-500 to-blue-600"},{l:"A",name:"Analyse",sub:isTrained?`${totalAnomalies} anomalies`:"Training...",c:"from-violet-500 to-violet-600"},{l:"P",name:"Plan",sub:"Strategy selection",c:"from-amber-500 to-amber-600"},{l:"E",name:"Execute",sub:"Auto-remediation",c:"from-red-500 to-red-600"},{l:"K",name:"Knowledge",sub:"Blockchain audit",c:"from-emerald-500 to-emerald-600"}].map((p,i,arr)=>(
          <React.Fragment key={p.l}>
            <div className="text-center group cursor-default"><div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${p.c} flex items-center justify-center text-white text-xl font-black mx-auto mb-3 shadow-lg group-hover:scale-110 transition-transform duration-200`}>{p.l}</div><div className="text-[13px] font-semibold">{p.name}</div><div className="text-[11px] text-zinc-500 mt-1">{p.sub}</div></div>
            {i<arr.length-1&&<div className="flex-1 max-w-16 h-px bg-gradient-to-r from-zinc-700 to-zinc-800 mb-8"/>}
          </React.Fragment>
        ))}
      </div>
    </Panel>
  </>);
}

function Services({ serviceHealth, aiStatus }) {
  return (<>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {SERVICES.map(svc=>{const up=serviceHealth[svc.id]?.up;const buf=aiStatus?.buffer_sizes?.[svc.id]||0;return(
        <div key={svc.id} className={`rounded-xl border transition-all duration-200 hover:border-zinc-600 ${up?"border-zinc-800 bg-zinc-900/50":"border-red-900/40 bg-red-950/20"}`}>
          <div className="p-5"><div className="flex items-center justify-between mb-4"><div className="flex items-center gap-3"><span className="text-2xl">{svc.icon}</span><div><div className="text-[15px] font-bold">{svc.name}</div><div className="text-xs text-zinc-500">:{svc.port}</div></div></div><span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${up?"bg-emerald-500/10 text-emerald-400 border border-emerald-500/20":"bg-red-500/10 text-red-400 border border-red-500/20"}`}>{up?"● Healthy":"● Down"}</span></div>
            <div className="grid grid-cols-3 gap-3 text-center">{[["Latency",svc.sla.latency,"ms"],["Error",svc.sla.error,"%"],["Avail",svc.sla.avail,"%"]].map(([l,v,u])=><div key={l} className="bg-zinc-800/50 rounded-lg p-2.5"><div className="text-[10px] text-zinc-500 uppercase tracking-wider">{l}</div><div className="text-base font-bold mt-1">{v}<span className="text-[10px] text-zinc-500 ml-0.5">{u}</span></div></div>)}</div>
            <div className="mt-4"><div className="flex justify-between text-[10px] text-zinc-500 mb-1.5"><span>Buffer</span><span>{buf}/200</span></div><div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-700" style={{width:`${Math.min((buf/200)*100,100)}%`}}/></div></div>
          </div></div>);})}
    </div>
    <Panel title="SLA Contract Table" sub="Encoded as Solidity smart contracts" className="mt-5">
      <div className="overflow-x-auto mt-3"><table className="w-full text-sm"><thead><tr className="border-b border-zinc-800">{["Consumer","Provider","Max Latency","Max Error","Min Avail","Status"].map(h=><th key={h} className="text-left py-3 px-4 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">{h}</th>)}</tr></thead>
        <tbody>{[["Order","Payment","200ms","0.5%","99.5%"],["Order","Inventory","150ms","0.1%","99.9%"],["Order","Shipping","300ms","1.0%","99.0%"],["All","Notification","1000ms","5.0%","95.0%"]].map((row,i)=><tr key={i} className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors">{row.map((c,j)=><td key={j} className="py-3 px-4 text-[13px] text-zinc-300">{c}</td>)}<td className="py-3 px-4"><span className="text-[10px] font-semibold px-2 py-1 rounded bg-emerald-500/10 text-emerald-400">ACTIVE</span></td></tr>)}</tbody></table></div>
    </Panel>
  </>);
}

function Analytics({ aiStatus, metricsHistory, anomalyHistory }) {
  const bufferData = Object.entries(aiStatus?.buffer_sizes||{}).map(([n,v])=>({name:n.replace("-service",""),value:v}));
  return (<>
    <div className="grid grid-cols-2 gap-4">
      <Panel title="Metrics Ingestion" sub="Cumulative count"><div className="h-52 mt-2"><ResponsiveContainer width="100%" height="100%"><AreaChart data={metricsHistory}><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3}/><stop offset="100%" stopColor="#3b82f6" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#ffffff06"/><XAxis dataKey="time" tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false} width={45}/><Tooltip contentStyle={{background:"#18181b",border:"1px solid #27272a",borderRadius:8,fontSize:12,boxShadow:"0 8px 32px #00000066"}}/><Area type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} fill="url(#g1)" name="Metrics" dot={false} activeDot={{r:4,strokeWidth:0}}/></AreaChart></ResponsiveContainer></div></Panel>
      <Panel title="Anomaly Detection" sub="Cumulative anomalies"><div className="h-52 mt-2"><ResponsiveContainer width="100%" height="100%"><AreaChart data={anomalyHistory}><defs><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ef4444" stopOpacity={0.3}/><stop offset="100%" stopColor="#ef4444" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#ffffff06"/><XAxis dataKey="time" tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false} width={30}/><Tooltip contentStyle={{background:"#18181b",border:"1px solid #27272a",borderRadius:8,fontSize:12,boxShadow:"0 8px 32px #00000066"}}/><Area type="monotone" dataKey="value" stroke="#ef4444" strokeWidth={2} fill="url(#g2)" name="Anomalies" dot={false} activeDot={{r:4,strokeWidth:0}}/></AreaChart></ResponsiveContainer></div></Panel>
    </div>
    <div className="grid grid-cols-3 gap-4">
      <Panel title="Buffer Utilisation" sub="Per-service data points"><div className="h-52 mt-2"><ResponsiveContainer width="100%" height="100%"><BarChart data={bufferData} barSize={20}><CartesianGrid strokeDasharray="3 3" stroke="#ffffff06"/><XAxis dataKey="name" tick={{fill:"#71717a",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#52525b",fontSize:10}} axisLine={false} tickLine={false} width={30}/><Tooltip contentStyle={{background:"#18181b",border:"1px solid #27272a",borderRadius:8,fontSize:12,boxShadow:"0 8px 32px #00000066"}} cursor={{fill:"#ffffff06"}}/><Bar dataKey="value" name="Buffer" radius={[6,6,0,0]}>{bufferData.map((_,i)=><Cell key={i} fill={["#3b82f6","#8b5cf6","#22c55e","#f59e0b","#ef4444"][i%5]}/>)}</Bar></BarChart></ResponsiveContainer></div></Panel>
      <Panel title="Detection Models"><div className="mt-3 space-y-3">{[{name:"Isolation Forest",type:"Unsupervised point anomaly",s:aiStatus?.trained},{name:"LSTM Autoencoder",type:"Temporal pattern analysis",s:aiStatus?.trained}].map(m=><div key={m.name} className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/40 hover:bg-zinc-800/60 transition-colors"><div><div className="text-[13px] font-semibold">{m.name}</div><div className="text-[11px] text-zinc-500 mt-0.5">{m.type}</div></div><span className={`text-[10px] font-bold px-2 py-1 rounded ${m.s?"bg-emerald-500/10 text-emerald-400":"bg-amber-500/10 text-amber-400"}`}>{m.s?"Active":"Training"}</span></div>)}</div></Panel>
      <Panel title="Adaptation Strategies"><div className="mt-3 space-y-2">{[{n:"Horizontal Scale",t:"CPU/Mem > 80%",i:"⬆",c:"text-blue-400"},{n:"Traffic Reroute",t:"Latency breach",i:"↗",c:"text-violet-400"},{n:"Circuit Break",t:"Error > 5%",i:"⊘",c:"text-red-400"},{n:"Proactive Warm",t:"WARNING trend",i:"♨",c:"text-amber-400"}].map(s=><div key={s.n} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-zinc-800/40 transition-colors cursor-default"><span className={`text-lg ${s.c}`}>{s.i}</span><div><div className="text-[12px] font-semibold">{s.n}</div><div className="text-[10px] text-zinc-500">{s.t}</div></div></div>)}</div></Panel>
    </div>
  </>);
}

function Blockchain() {
  return (<>
    <div className="grid grid-cols-3 gap-4">
      <Kpi label="Network" value="Hardhat" sub="Local Ethereum" color="text-indigo-400"/>
      <Kpi label="Smart Contracts" value="2" sub="Registry + Enforcement" color="text-emerald-400"/>
      <Kpi label="Chain ID" value="31337" sub="localhost:8545" color="text-amber-400"/>
    </div>
    <div className="grid grid-cols-2 gap-4 mt-5">
      {[{name:"SLARegistry.sol",desc:"Stores inter-service SLA definitions",fns:["createSLA(consumer, provider, ...)","getSLA(slaId)","getAllSLAIds()","getSLACount()"],info:"4 SLAs registered"},{name:"SLAEnforcement.sol",desc:"Records violations immutably, triggers penalties after 3 CRITICALs",fns:["reportViolation(serviceId, ...)","getViolation(id)","getViolationCount()","getServiceViolationCount(id)"],info:"Penalty: THROTTLE_AND_REROUTE"}].map(c=>
        <Panel key={c.name} title={c.name} sub={c.desc}><div className="mt-3 space-y-1.5">{c.fns.map(f=><div key={f} className="text-[12px] font-mono text-emerald-400/80 py-1.5 px-3 rounded bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors">→ {f}</div>)}<div className="text-[11px] text-amber-400 mt-3 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/10">{c.info}</div></div></Panel>
      )}
    </div>
    <Panel title="Immutable Audit Trail" sub="Every field stored permanently on-chain" className="mt-5">
      <div className="overflow-x-auto mt-3"><table className="w-full text-sm"><thead><tr className="border-b border-zinc-800">{["Field","Solidity Type","On-Chain","Tamper-Proof","Disputable"].map(h=><th key={h} className="text-left py-2.5 px-4 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">{h}</th>)}</tr></thead>
        <tbody>{[["Timestamp","uint256"],["Service ID","string"],["Severity","string"],["Latency (ms)","uint256"],["Error Rate (bps)","uint256"],["AI Model Version","string"],["AI Confidence","uint256"],["Block Number","uint256"]].map(([f,t],i)=><tr key={i} className="border-b border-zinc-800/30 hover:bg-zinc-800/20 transition-colors"><td className="py-2.5 px-4 text-[13px] font-medium">{f}</td><td className="py-2.5 px-4 text-[12px] font-mono text-violet-400">{t}</td><td className="py-2.5 px-4 text-emerald-400">✓</td><td className="py-2.5 px-4 text-emerald-400">✓</td><td className="py-2.5 px-4 text-red-400">✗</td></tr>)}</tbody></table></div>
    </Panel>
  </>);
}

function Kpi({label,value,sub,color}){return(<div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors"><div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">{label}</div><div className={`text-3xl font-extrabold mt-2 ${color}`}>{value}</div><div className="text-[12px] text-zinc-500 mt-1">{sub}</div></div>);}
function Panel({title,sub,children,className=""}){return(<div className={`bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 hover:border-zinc-700/60 transition-colors ${className}`}><h3 className="text-[14px] font-bold">{title}</h3>{sub&&<p className="text-[11px] text-zinc-500 mt-1">{sub}</p>}{children}</div>);}
function fmt(n){return n>=1e6?(n/1e6).toFixed(1)+"M":n>=1e3?(n/1e3).toFixed(1)+"K":String(n);}