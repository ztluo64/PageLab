import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  Cpu, LayoutDashboard, Play, Pause, StepForward, StepBack, RotateCcw, BarChart3,
  FlaskConical, BookOpen, Sun, Moon, Github, RefreshCw, Download, ArrowRight,
  CheckCircle2, AlertCircle, Layers, Activity, ChevronRight, Terminal, Menu
} from 'lucide-react';
import { algorithms, api, BELADY, download, downloadJSON, errorText, label, parseReferences, percent } from './api';
import type { Algorithm, Comparison, Frame, Policy, Preset, Result, Sensitivity, Step } from './api';

type Page = 'overview' | 'simulator' | 'comparison' | 'experiments' | 'documentation';
type Config = { raw: string; frames: number; algorithm: Algorithm };
const initial: Config = { raw: BELADY.join(', '), frames: 3, algorithm: 'FIFO' };
const nav = [
  {id:'overview', title:'项目概览', en:'Overview', icon:LayoutDashboard},
  {id:'simulator', title:'交互模拟', en:'Simulator', icon:Play},
  {id:'comparison', title:'算法对比', en:'Comparison', icon:BarChart3},
  {id:'experiments', title:'实验中心', en:'Experiments', icon:FlaskConical},
  {id:'documentation', title:'原理文档', en:'Documentation', icon:BookOpen}
] as const;
const colors: Record<Algorithm,string> = {FIFO:'#527be3', LRU:'#149d84', CLOCK:'#9b74df'};
const names: Record<Algorithm,string> = {FIFO:'先进先出', LRU:'最近最少使用', CLOCK:'时钟置换'};
const pageValue = (p: Frame) => p === null ? '—' : String(p);
const eventName = (s: Step) => s.event === 'hit' ? '命中' : s.event === 'fill' ? '缺页 · 装入' : '缺页 · 置换';

function readPage(): Page {
  const p = window.location.hash.slice(1);
  return nav.some(x => x.id === p) ? p as Page : 'overview';
}
function Panel({title, subtitle, actions, children, className = ''}: {title?: string; subtitle?: string; actions?: ReactNode; children: ReactNode; className?: string}) {
  return <section className={'panel ' + className}>
    {(title || actions) && <div className="panel-head"><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="actions">{actions}</div>}</div>}
    {children}
  </section>;
}
function Heading({eyebrow,title,description}: {eyebrow:string;title:string;description:string}) {
  return <header className="page-heading"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></header>;
}
function ErrorNotice({message}: {message:string}) { return message ? <div className="error" role="alert"><AlertCircle size={17}/><span>{message}</span></div> : null; }
function Empty({text}: {text:string}) { return <div className="empty"><Layers size={30}/><p>{text}</p></div>; }
function Metric({title,value,detail,kind=''}: {title:string;value:string|number;detail?:string;kind?:string}) {
  return <div className={'metric '+kind}><span>{title}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div>;
}
function Seq({values, cursor, onSelect}: {values:number[];cursor?:number;onSelect?:(n:number)=>void}) {
  return <div className="sequence">{values.map((p,i)=>onSelect ?
    <button type="button" key={i} className={'page-chip '+(cursor===i+1?'current':i<(cursor??0)?'past':'')} onClick={()=>onSelect(i+1)} title={'访问 #'+(i+1)}><small>{i+1}</small>{p}</button> :
    <span className="page-chip" key={i}>{p}</span>)}</div>;
}
function ConfigForm({config,setConfig,busy,onRun,compare=false}: {config:Config;setConfig:(c:Config)=>void;busy:boolean;onRun:()=>void;compare?:boolean}) {
  const submit = (e:FormEvent) => { e.preventDefault(); onRun(); };
  return <form className="config-form" onSubmit={submit}>
    <label className="field wide"><span>页面访问序列</span><textarea value={config.raw} disabled={busy} onChange={e=>setConfig({...config,raw:e.target.value})} rows={2} spellCheck={false} placeholder="1, 2, 3, 1, 4"/><small>1–30 个非负整数，支持逗号或空格分隔。</small></label>
    {!compare && <label className="field"><span>置换算法</span><select value={config.algorithm} disabled={busy} onChange={e=>setConfig({...config,algorithm:e.target.value as Algorithm})}>{algorithms.map(a=><option key={a} value={a}>{label(a)} · {names[a]}</option>)}</select></label>}
    <label className="field"><span>物理页框数</span><select value={config.frames} disabled={busy} onChange={e=>setConfig({...config,frames:Number(e.target.value)})}>{[2,3,4,5].map(n=><option key={n} value={n}>{n} 个页框</option>)}</select></label>
    <div className="form-actions"><button type="button" disabled={busy} className="btn secondary" onClick={()=>setConfig({...config,raw:BELADY.join(', '),frames:3})}>载入经典反例</button><button className="btn primary" disabled={busy} type="submit">{busy?<RefreshCw className="spin" size={17}/>:<Play size={17}/>} {busy?'正在计算…':compare?'运行对照实验':'生成模拟轨迹'}</button></div>
  </form>;
}
function Trace({result,cursor,onSelect}: {result:Result;cursor:number;onSelect?:(n:number)=>void}) {
  return <div className="table-scroll"><table className="trace-table"><thead><tr><th className="sticky">访问步骤</th>{result.steps.map(s=><th key={s.step} className={s.step===cursor?'active-col':''}>{onSelect?<button type="button" className="step-link" onClick={()=>onSelect(s.step)} aria-label={'跳转到步骤 '+s.step}>{s.step}</button>:s.step}</th>)}</tr>
    <tr><th className="sticky">访问页</th>{result.steps.map(s=><th key={s.step} className={s.step===cursor?'active-col':''}>{s.step<=cursor?s.page:'·'}</th>)}</tr></thead>
    <tbody>{result.initial_state.frames.map((_,f)=><tr key={f}><th className="sticky">F{f}</th>{result.steps.map(s=><td key={s.step} className={s.step===cursor?'active-col':''}>{s.step<=cursor?<span className={'trace-cell '+(s.target_frame===f?(s.hit?'hit':'fault'):'')}>{pageValue(s.frames_after[f])}</span>:<span className="trace-cell pending">·</span>}</td>)}</tr>)}
    <tr><th className="sticky">结果</th>{result.steps.map(s=><td key={s.step} className={s.step===cursor?'active-col':''}>{s.step<=cursor?<span className={'pill '+(s.hit?'hit':'fault')}>{s.hit?'H':'F'}</span>:'·'}</td>)}</tr>
    <tr><th className="sticky">淘汰页</th>{result.steps.map(s=><td key={s.step} className={s.step===cursor?'active-col':''}>{s.step<=cursor?pageValue(s.evicted_page):'·'}</td>)}</tr>
    </tbody></table></div>;
}
function ClockScan({step}: {step:Step}) {
  const [position,setPosition]=useState(0);
  const scans=step.clock_scan;
  if (!scans.length) return <p className="muted">本次命中，无需扫描；引用位置 1，指针保持不变。</p>;
  const bits=[...(step.policy_state_before.reference_bits??[])];
  let pointer=step.policy_state_before.pointer??0;
  let frames=[...step.frames_before];
  for(const s of scans.slice(0,position)) {
    if(s.action==='second_chance'){bits[s.frame]=0;pointer=(s.frame+1)%bits.length;}
    else {frames=[...step.frames_after];bits.splice(0,bits.length,...(step.policy_state_after.reference_bits??[]));pointer=step.policy_state_after.pointer??0;}
  }
  return <div className="scan-block"><div className="clock-ring">
    <svg viewBox="0 0 260 220" aria-label="Clock 页框环形示意图">
      <circle cx="130" cy="110" r="73" fill="none" stroke="var(--line)" strokeWidth="2" strokeDasharray="4 5"/>
      <circle cx="130" cy="110" r="5" fill="var(--accent)"/>
      {frames.map((p,i)=>{const a=-Math.PI/2+i*2*Math.PI/frames.length;const x=130+73*Math.cos(a),y=110+73*Math.sin(a);return <g key={i}>
        {i===pointer&&<line x1="130" y1="110" x2={130+42*Math.cos(a)} y2={110+42*Math.sin(a)} stroke="var(--accent)" strokeWidth="4" strokeLinecap="round"/>}
        <circle cx={x} cy={y} r="27" fill={i===pointer?'var(--accent-soft)':'var(--surface)'} stroke={i===pointer?'var(--accent)':'var(--line)'} strokeWidth="2"/>
        <text x={x} y={y-9} textAnchor="middle" fontSize="9" fill="var(--muted)">F{i}</text><text x={x} y={y+5} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">{p!==null&&String(p).length>5?'…':pageValue(p)}</text>
        <text x={x} y={y+17} textAnchor="middle" fontSize="9" fill="var(--muted)">R={bits[i]}</text>
        <title>{'F'+i+' · 页 '+pageValue(p)+' · R='+bits[i]}</title></g>})}
      <text x="130" y="132" textAnchor="middle" fontSize="10" fill="var(--muted)">指针 F{pointer}</text>
    </svg>
    <div><div className="eyebrow">SCAN REPLAY</div><h3>第二次机会扫描</h3><p className="muted">扫描进度 {position} / {scans.length}。仅回放后端已记录的扫描事件。</p>
      <div className="actions"><button className="btn secondary" disabled={position===0} onClick={()=>setPosition(p=>p-1)}>上一步</button><button className="btn primary" disabled={position===scans.length} onClick={()=>setPosition(p=>p+1)}>下一扫描</button></div></div></div>
    <ol className="scan-list">{scans.map((s,i)=><li className={i<position?'done':''} key={i}><span>F{s.frame} · 页 {pageValue(s.page)} · R={s.bit_before}</span><strong>{s.action==='second_chance'?'清零并继续':s.action==='fill_empty'?'装入空页框':'选择淘汰页'}</strong></li>)}</ol>
  </div>;
}
function PolicyView({algorithm,policy,frames}: {algorithm:Algorithm;policy:Policy;frames:Frame[]}) {
  if(algorithm==='FIFO') return <div className="policy"><span>FIFO 队列（最早 → 最晚）</span><div className="queue">{(policy.queue??[]).map((f,i)=><span key={f}>{i>0&&<ChevronRight size={13}/>}<b>F{f} · {pageValue(frames[f])}</b></span>)}{!policy.queue?.length&&<span className="muted">空队列</span>}</div></div>;
  if(algorithm==='LRU') return <div className="policy"><span>最近访问的步骤编号</span><div className="queue">{(policy.last_used??[]).map((t,i)=><span key={i}><b>F{i} · {t<0?'未访问':t}</b></span>)}</div></div>;
  return <div className="policy"><span>Clock 引用位与下一次扫描指针</span><div className="queue">{(policy.reference_bits??[]).map((b,i)=><span key={i}><b className={policy.pointer===i?'pointer':''}>F{i} · R={b}{policy.pointer===i?' ←':''}</b></span>)}</div></div>;
}
function StepDetail({result,cursor}: {result:Result;cursor:number}) {
  const step=result.steps[cursor-1];
  const state=step?{frames:step.frames_after,policy:step.policy_state_after}:result.initial_state;
  const before=step?.frames_before??result.initial_state.frames;
  return <div className="detail-grid"><Panel title="页框状态" subtitle={step?'访问前 → 访问后':'初始状态 · 页框全部为空'}>
    <div className="frames">{state.frames.map((p,i)=><div key={i} className={'frame '+(step?.target_frame===i?(step.hit?'hit-frame':'fault-frame'):'')}><span>FRAME {i}</span><strong title={pageValue(p)}>{pageValue(p)}</strong><small>{step&&before[i]!==p?pageValue(before[i])+' → '+pageValue(p):p===null?'空闲':'已占用'}</small>{result.input.algorithm==='CLOCK'&&<small>R={state.policy.reference_bits?.[i]} {state.policy.pointer===i?'· 指针':''}</small>}</div>)}</div>
    <PolicyView algorithm={result.input.algorithm} policy={state.policy} frames={state.frames}/>
    </Panel><Panel title="当前决策" subtitle={step?'STEP '+step.step:'STEP 0'}>
    {step?<><div className="decision"><span className={'pill '+(step.hit?'hit':'fault')}>{eventName(step)}</span><h3>访问页 {step.page}</h3><p>{step.hit?'页面已存在于 F'+step.target_frame+'，不发生淘汰。':step.event==='fill'?'装入空闲页框 F'+step.target_frame+'。':'淘汰页 '+step.evicted_page+'，将新页装入 F'+step.target_frame+'。'}</p></div>
    <p className="muted">{step.explanation}</p>{result.input.algorithm==='CLOCK'&&<ClockScan key={cursor} step={step}/>}</>:<p className="muted">点击单步执行或自动播放，观察第一次页面访问。</p>}
    </Panel></div>;
}
function Playback({cursor,total,setCursor}: {cursor:number;total:number;setCursor:(n:number)=>void}) {
  const [playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState(600);
  useEffect(()=>{if(!playing||cursor>=total)return;const timer=window.setTimeout(()=>setCursor(cursor+1),speed);return()=>window.clearTimeout(timer);},[playing,cursor,total,speed,setCursor]);
  useEffect(()=>{if(cursor>=total)setPlaying(false);},[cursor,total]);
  const move=(n:number)=>{setPlaying(false);setCursor(Math.max(0,Math.min(n,total)));};
  return <div className="playback">
    <div className="playbar"><div className="actions">
      <button className="icon-btn" title="重置" aria-label="重置" onClick={()=>move(0)}><RotateCcw size={17}/></button>
      <button className="icon-btn" aria-label="上一步" title="上一步" disabled={cursor===0} onClick={()=>move(cursor-1)}><StepBack size={18}/></button>
      <button className="btn primary" onClick={()=>{if(cursor===total)setCursor(0);setPlaying(p=>!p);}}>{playing?<Pause size={17}/>:<Play size={17}/>} {playing?'暂停':'自动播放'}</button>
      <button className="icon-btn" aria-label="下一步" title="下一步" disabled={cursor===total} onClick={()=>move(cursor+1)}><StepForward size={18}/></button>
      <button className="btn secondary" disabled={cursor===total} onClick={()=>move(total)}>完整运行</button>
    </div><label className="speed">速度 <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={1200}>0.5×</option><option value={600}>1×</option><option value={300}>2×</option></select></label></div>
    <div className="range-row"><input aria-label="播放进度" type="range" min={0} max={total} value={cursor} onChange={e=>move(Number(e.target.value))}/><strong>{cursor} / {total}</strong></div>
  </div>;
}
function Simulator({config,setConfig}: {config:Config;setConfig:(c:Config)=>void}) {
  const [result,setResult]=useState<Result|null>(null);
  const [cursor,setCursor]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [serial,setSerial]=useState(0);
  const change=(c:Config)=>{setConfig(c);setResult(null);setCursor(0);setError('');};
  async function run(){
    setBusy(true);setError('');setResult(null);setCursor(0);
    try{const references=parseReferences(config.raw);const r=await api.simulate({algorithm:config.algorithm,references,frame_count:config.frames});setResult(r);setSerial(n=>n+1);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function save(format:'json'|'csv'){
    if(!result)return;setError('');
    try{download(await api.export(result.input,format),'pagelab_'+result.input.algorithm.toLowerCase()+'_'+result.input.frame_count+'frames.'+format);}
    catch(e){setError(errorText(e));}
  }
  const s=result?.steps[cursor-1];const hits=s?.cumulative_hits??0;const faults=s?.cumulative_faults??0;
  return <><Heading eyebrow="01 / INTERACTIVE SIMULATION" title="交互式页面置换模拟器" description="输入页面访问序列，从空页框开始，观察每一次命中、装入与淘汰。"/>
    <Panel title="实验参数" subtitle="计算由 FastAPI 后端完成"><ConfigForm config={config} setConfig={change} busy={busy} onRun={run}/></Panel>
    <ErrorNotice message={error}/>
    {!result?<Panel><Empty text={busy?'正在获取模拟轨迹…':'配置参数并生成模拟轨迹，开始实验。'}/></Panel>:<>
      <div className="metric-grid"><Metric title="访问进度" value={cursor+'/'+result.summary.total_references} detail="当前播放位置"/><Metric title="缺页次数" value={faults} detail={'全程 '+result.summary.total_faults+' 次'} kind="fault-metric"/><Metric title="命中次数" value={hits} detail={'全程 '+result.summary.total_hits+' 次'} kind="hit-metric"/><Metric title="当前缺页率" value={cursor?percent(faults/cursor):'—'} detail={'全程 '+percent(result.summary.fault_rate)}/></div>
      <Panel title="访问序列与控制台" subtitle={label(result.input.algorithm)+' · '+result.input.frame_count+' 个页框'} actions={<><button className="btn secondary" onClick={()=>void save('json')}><Download size={15}/> JSON</button><button className="btn secondary" onClick={()=>void save('csv')}><Download size={15}/> CSV</button></>}>
        <Seq values={result.input.references} cursor={cursor} onSelect={setCursor}/><Playback key={serial} cursor={cursor} total={result.steps.length} setCursor={setCursor}/>
        <p className="muted tiny">导出包含完整实验轨迹，而非仅当前播放位置。</p></Panel>
      <StepDetail result={result} cursor={cursor}/>
      <Panel title="逐步状态轨迹" subtitle="点击步骤编号定位 · H = 命中 · F = 缺页"><Trace result={result} cursor={cursor} onSelect={setCursor}/></Panel>
      <Panel title="访问记录"><div className="table-scroll"><table><thead><tr>{['步骤','访问页','事件','目标页框','淘汰页','累计命中','累计缺页'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{result.steps.slice(0,cursor).map(s=><tr key={s.step} onClick={()=>setCursor(s.step)}><td>{s.step}</td><td>{s.page}</td><td><span className={'pill '+(s.hit?'hit':'fault')}>{eventName(s)}</span></td><td>F{s.target_frame}</td><td>{pageValue(s.evicted_page)}</td><td>{s.cumulative_hits}</td><td>{s.cumulative_faults}</td></tr>)}</tbody></table></div>{cursor===0&&<p className="muted">尚未播放任何访问步骤。</p>}</Panel>
    </>}
  </>;
}
function SensitivityChart({data}: {data:Sensitivity}) {
  const points=data.results;const max=Math.max(1,data.input.references.length);
  const x=(i:number)=>58+i*112;const y=(v:number)=>190-155*v/max;
  return <div className="sensitivity-chart">
    <div className="legend">{algorithms.map(a=><span key={a}><i style={{background:colors[a]}}/>{label(a)}</span>)}</div>
    <svg viewBox="0 0 450 230" role="img" aria-label="页框数量与缺页次数折线图，具体数值见下方表格">
      {[0,.25,.5,.75,1].map(f=><g key={f}><line x1="58" y1={y(max*f)} x2="394" y2={y(max*f)} stroke="var(--line)" strokeDasharray="4 4"/><text x="47" y={y(max*f)+4} textAnchor="end" fill="var(--muted)" fontSize="10">{Number((max*f).toFixed(2))}</text></g>)}
      {points.map((r,i)=><text key={r.frame_count} x={x(i)} y="208" textAnchor="middle" fill="var(--muted)" fontSize="11">{r.frame_count} 页框</text>)}
      {algorithms.map((a,k)=><g key={a}><polyline points={points.map((r,i)=>x(i)+','+y(r.algorithms[a].total_faults)).join(' ')} fill="none" stroke={colors[a]} strokeWidth="3" strokeDasharray={k===2?'7 4':undefined}/>{points.map((r,i)=><circle key={r.frame_count} cx={x(i)} cy={y(r.algorithms[a].total_faults)} r="4" fill="var(--surface)" stroke={colors[a]} strokeWidth="2"><title>{label(a)+' · '+r.frame_count+' 页框 · '+r.algorithms[a].total_faults+' 次缺页'}</title></circle>)}</g>)}
    </svg>
  </div>;
}
function ComparisonPage({config,setConfig}: {config:Config;setConfig:(c:Config)=>void}) {
  const [result,setResult]=useState<Comparison|null>(null);
  const [sensitivity,setSensitivity]=useState<Sensitivity|null>(null);
  const [cursor,setCursor]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [serial,setSerial]=useState(0);
  function change(c:Config){setConfig(c);setResult(null);setSensitivity(null);setError('');}
  async function run(){
    setBusy(true);setError('');setResult(null);setSensitivity(null);
    try{const references=parseReferences(config.raw);const [r,s]=await Promise.all([api.compare({references,frame_count:config.frames}),api.sensitivity(references)]);setResult(r);setSensitivity(s);setCursor(references.length);setSerial(n=>n+1);}
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  const anomalies = sensitivity?algorithms.flatMap(a=>sensitivity.results.slice(1).flatMap((r,i)=>{const p=sensitivity.results[i];return r.algorithms[a].total_faults>p.algorithms[a].total_faults?[label(a)+'：'+p.frame_count+' → '+r.frame_count+' 页框，缺页 '+p.algorithms[a].total_faults+' → '+r.algorithms[a].total_faults]:[];})):[];
  return <><Heading eyebrow="02 / CONTROLLED COMPARISON" title="算法对比与容量分析" description="控制输入与初始状态一致，比较三种算法的完整轨迹及不同页框容量下的表现。"/>
    <Panel title="统一实验参数"><ConfigForm config={config} setConfig={change} busy={busy} onRun={run} compare/></Panel><ErrorNotice message={error}/>
    {!result||!sensitivity?<Panel><Empty text={busy?'正在执行对照实验…':'运行实验后查看三算法对比及容量敏感性。'}/></Panel>:<>
      <Panel title="最终指标对照" subtitle={result.input.references.length+' 次访问 · '+result.input.frame_count+' 个页框 · 缺页率越低越好'} actions={<button className="btn secondary" onClick={()=>downloadJSON({comparison:result,sensitivity},'pagelab_comparison.json')}><Download size={16}/> 完整对照 JSON</button>}>
        <div className="compare-cards">{algorithms.map(a=>{const s=result.results[a].summary;return <div key={a} className="compare-card"><div className="compare-label"><i style={{background:colors[a]}}/>{label(a)}<span>{names[a]}</span></div><strong>{percent(s.fault_rate)}</strong><div className="bar"><i style={{width:percent(s.fault_rate),background:colors[a]}}/></div><small>{s.total_faults} 缺页 · {s.total_hits} 命中 · {s.total_replacements} 置换</small></div>;})}</div>
        <div className="table-scroll"><table><thead><tr><th>算法</th><th>访问次数</th><th>缺页</th><th>命中</th><th>淘汰</th><th>缺页率</th><th>命中率</th></tr></thead><tbody>{algorithms.map(a=>{const s=result.results[a].summary;return <tr key={a}><th>{label(a)}</th><td>{s.total_references}</td><td>{s.total_faults}</td><td>{s.total_hits}</td><td>{s.total_replacements}</td><td>{percent(s.fault_rate)}</td><td>{percent(s.hit_rate)}</td></tr>;})}</tbody></table></div>
      </Panel>
      <Panel title="同步轨迹回放" subtitle="三种算法使用同一播放位置"><Playback key={serial} cursor={cursor} total={result.input.references.length} setCursor={setCursor}/><Seq values={result.input.references} cursor={cursor} onSelect={setCursor}/>
        {algorithms.map(a=><div className="compare-trace" key={a}><h3><i style={{background:colors[a]}}/>{label(a)} <span className="muted">累计缺页 {result.results[a].steps[cursor-1]?.cumulative_faults??0}</span></h3><Trace result={result.results[a]} cursor={cursor} onSelect={setCursor}/></div>)}
      </Panel>
      <Panel title="页框容量敏感性" subtitle="纵轴：缺页次数 · 横轴：页框数量 2–5">
        <SensitivityChart data={sensitivity}/>
        <div className="table-scroll"><table><thead><tr><th>页框数</th>{algorithms.map(a=><th key={a}>{label(a)} 缺页</th>)}</tr></thead><tbody>{sensitivity.results.map(r=><tr key={r.frame_count}><th>{r.frame_count}</th>{algorithms.map(a=><td key={a}>{r.algorithms[a].total_faults}</td>)}</tr>)}</tbody></table></div>
        <div className={'callout '+(anomalies.length?'warning':'')}><strong>{anomalies.length?'观察到容量异常':'本序列未观察到容量异常'}</strong>{anomalies.map(a=><p key={a}>{a}</p>)}<p>这是当前输入下的实验观察，不代表其他访问序列或所有算法实现的普遍结论。</p></div>
      </Panel>
    </>}
  </>;
}
function Overview({go,load,presets}: {go:(p:Page)=>void;load:(p:Preset)=>void;presets:Preset[]}) {
  return <><div className="hero"><div className="eyebrow">OPERATING SYSTEMS / INTERACTIVE LAB</div><h1>在每一次访问中，<br/>理解页面置换。</h1><p>一个面向操作系统原理课程的实验工作台。通过可复现的模拟、逐步状态轨迹和对照实验，理解虚拟内存中的缺页与置换机制。</p><div className="actions"><button className="btn primary" onClick={()=>go('simulator')}><Play size={18}/> 开始模拟 <ArrowRight size={16}/></button><button className="btn secondary" onClick={()=>go('experiments')}>探索实验</button></div><div className="hero-orbit" aria-hidden="true"><div className="orbit-ring"/>{[1,2,3,4,5,6].map((n,i)=><div key={n} className={'orbit-block ob'+i}>{n}</div>)}<Cpu size={50}/></div></div>
    <div className="metric-grid"><Metric title="置换策略" value="03" detail="FIFO / LRU / Clock"/><Metric title="预置实验" value={presets.length||'—'} detail="从后端加载"/><Metric title="页框范围" value="2–5" detail="单进程、空页框初始状态"/><Metric title="序列上限" value="30" detail="逐次访问、可重复运行"/></div>
    <Panel title="三种经典策略" subtitle="观察每一种决策使用的信息"><div className="algorithm-grid">{algorithms.map(a=><div className="algorithm-card" key={a}><div className="algorithm-icon" style={{color:colors[a]}}><Layers size={22}/></div><h3>{label(a)}</h3><p>{names[a]}</p><small>{a==='FIFO'?'根据装入顺序选择淘汰页。':a==='LRU'?'根据最近访问时间选择淘汰页。':'利用引用位提供第二次机会。'}</small></div>)}</div></Panel>
    <Panel title="快速实验" subtitle="先提出假设，再运行并核对结果"><div className="quick-grid">{presets.filter(p=>['E01','E02','E04'].includes(p.id)).map(p=><button className="quick" key={p.id} onClick={()=>load(p)}><span className="eyebrow">{p.id}</span><strong>{p.title}</strong><span>{p.question}</span><ArrowRight size={17}/></button>)}</div>{!presets.length&&<p className="muted">实验列表将在后端连接成功后显示。</p>}</Panel>
    <Panel title="实验流程"><div className="workflow">{['提出假设','配置输入','执行与观察','人工核对','导出证据'].map((s,i)=><div key={s}><b>0{i+1}</b><span>{s}</span></div>)}</div></Panel>
  </>;
}
function Experiments({presets,load,reload,error}: {presets:Preset[];load:(p:Preset)=>void;reload:()=>void;error:string}) {
  return <><Heading eyebrow="03 / EXPERIMENT LIBRARY" title="实验中心" description="选择课程预置案例，载入参数后可修改访问序列和页框数量，形成自己的实验记录。"/>
    <Panel title="实验案例库" subtitle="所有输入由后端提供 · 不预设学生的实验结论" actions={<button className="btn secondary" onClick={reload}><RefreshCw size={15}/> 刷新</button>}>
      <ErrorNotice message={error}/>{!presets.length?<Empty text="暂无案例，请启动后端并刷新。"/>:<div className="preset-grid">{presets.map(p=><article className="preset" key={p.id}><div className="preset-top"><span className="eyebrow">{p.id}</span><span className="tag">{p.required?'课程必做主题':'扩展机制'}</span></div><h3>{p.title}</h3><p>{p.description}</p><div className="question">{p.question}</div><div className="preset-meta">{p.references.length} 次访问 · {p.frame_count} 页框 · {p.algorithms.map(label).join(' / ')}</div><Seq values={p.references}/><button className="btn primary" onClick={()=>load(p)}>载入实验 <ArrowRight size={16}/></button></article>)}</div>}
    </Panel><Panel title="实验记录建议"><p>每位成员独立记录初始假设、输入参数、算法规则、人工推演、实际结果、模型建议核验与认识变化。下载的数据是程序证据，不能替代个人推演。</p></Panel>
  </>;
}
const pseudo:Record<Algorithm,string>={
  FIFO:'访问 page\n  若命中：保持队列\n  否则：\n    若有空闲页框：装入\n    否则：淘汰队首页框\n    将目标页框加入队尾',
  LRU:'访问 page，步骤 t\n  若命中：更新最近访问时间 t\n  否则：\n    若有空闲页框：装入\n    否则：选择最近访问时间最小的页框\n    更新目标页框的最近访问时间 t',
  CLOCK:'访问 page\n  若命中：R = 1，指针不动\n  否则从当前指针循环扫描：\n    空页框或 R = 0：装入\n    R = 1：清零并前进\n  装入后：R = 1，指针前进一位'
};
function Documentation() {
  return <><Heading eyebrow="04 / ALGORITHM REFERENCE" title="原理与实验指南" description="明确本平台的模型假设、算法约定和指标含义，再对实验现象进行解释。"/>
    <Panel title="实验模型"><div className="table-scroll"><table><tbody>{[['对象','单进程、离散页面访问'],['初始状态','所有页框为空'],['页框数','2–5，编号从 0 开始'],['访问序列','1–30 个非负安全整数'],['访问编号','从 1 开始'],['缺页率','缺页次数 / 访问次数'],['命中率','命中次数 / 访问次数'],['淘汰次数','缺页且原目标页框已有页面的次数']].map(([a,b])=><tr key={a}><th>{a}</th><td>{b}</td></tr>)}</tbody></table></div><p className="muted">本平台只模拟置换决策，不模拟真实缺页中断、磁盘 I/O、TLB、脏页或实际耗时。</p></Panel>
    {algorithms.map(a=><Panel key={a} title={label(a)+' · '+names[a]} subtitle={a==='CLOCK'?'初始指针 F0；所有引用位为 0；命中不移动指针。':a==='FIFO'?'命中不改变装入顺序。':'每次命中或装入均更新访问时间。'}><pre>{pseudo[a]}</pre></Panel>)}
    <Panel title="课程实验与人工核对"><p>使用相同输入比较三种算法；至少覆盖循环访问、局部集中访问、局部访问夹杂一次性扫描。选择不超过十二次访问的短序列手工推演，再与完整轨迹核对。对经典 Belady 反例比较不同页框数，并说明 FIFO、LRU 所利用的信息差异。</p><p>LRU 的栈包含性质说明同一序列增加页框不会增加 LRU 缺页次数；这不意味着 LRU 对每个序列都优于 FIFO。Clock 并非精确 LRU，表现依赖其规则和序列。</p><p>保存三至五段真实大模型关键交互，将建议与实验及人工证据对应，记录采纳或拒绝的原因。</p></Panel>
    <Panel title="系统与数据"><p>React + TypeScript 交互层调用 FastAPI 后端。所有算法轨迹由后端生成；前端仅负责播放与展示。JSON 保存完整轨迹，CSV 保存逐次访问记录，对照实验可导出包含全部轨迹与容量摘要的 JSON。</p><p>源码、依赖安装和 API 文档见 <a href="https://github.com/ztluo64/PageLab/tree/dev/frontend" target="_blank" rel="noreferrer">GitHub 项目</a>。</p></Panel>
  </>;
}
export default function App(){
  const [page,setPage]=useState<Page>(readPage);
  const [config,setConfig]=useState<Config>(initial);
  const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('pagelab-theme')==='dark'?'dark':'light';}catch{return 'light';}});
  const [health,setHealth]=useState<'checking'|'online'|'offline'>('checking');
  const [presets,setPresets]=useState<Preset[]>([]);
  const [presetError,setPresetError]=useState('');
  const [menu,setMenu]=useState(false);
  useEffect(()=>{const f=()=>setPage(readPage());window.addEventListener('hashchange',f);return()=>window.removeEventListener('hashchange',f);},[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('pagelab-theme',theme);}catch{/* no storage */}},[theme]);
  async function refresh(){setHealth('checking');try{const r=await api.health();setHealth(r.status==='ok'?'online':'offline');}catch{setHealth('offline');}}
  async function reload(){setPresetError('');try{setPresets((await api.presets()).experiments);}catch(e){setPresetError(errorText(e));}}
  useEffect(()=>{void refresh();void reload();const timer=window.setInterval(()=>void refresh(),20000);return()=>window.clearInterval(timer);},[]);
  function go(p:Page){window.location.hash=p;setPage(p);setMenu(false);window.scrollTo(0,0);}
  function load(p:Preset){setConfig({raw:p.references.join(', '),frames:p.frame_count,algorithm:p.algorithms[0]??'FIFO'});go(p.mode==='simulate'?'simulator':'comparison');}
  const current=nav.find(n=>n.id===page)!;
  return <div className="shell">
    <aside className={'sidebar '+(menu?'mobile-open':'')}><button className="brand" onClick={()=>go('overview')}><div className="brand-mark"><Cpu size={25}/></div><span><strong>PageLab</strong><small>虚拟内存实验室</small></span></button>
      <div className="nav-label">WORKSPACE</div><nav>{nav.map(n=><button key={n.id} className={'nav-item '+(page===n.id?'selected':'')} aria-current={page===n.id?'page':undefined} onClick={()=>go(n.id)}><n.icon size={19}/><span>{n.title}<small>{n.en}</small></span>{page===n.id&&<ChevronRight size={15}/>}</button>)}</nav>
      <div className="sidebar-foot"><div className="lab-note"><Terminal size={17}/><div><strong>操作系统原理</strong><small>课内实践 · 题目二</small></div></div><a className="repo-link" href="https://github.com/ztluo64/PageLab" target="_blank" rel="noreferrer"><Github size={17}/> GitHub 仓库 <ArrowRight size={14}/></a></div></aside>
    <div className="workspace"><header className="topbar"><div className="breadcrumb"><button className="icon-btn mobile-toggle" aria-label="打开导航" onClick={()=>setMenu(m=>!m)}><Menu size={20}/></button><span>实验工作台</span><ChevronRight size={15}/><strong>{current.title}</strong></div><div className="actions"><button className={'health '+health} onClick={()=>{void refresh();void reload();}} title="重新检查后端并加载实验"><i/>{health==='online'?'后端在线':health==='checking'?'连接检测中':'后端离线'}<RefreshCw size={13}/></button><button className="icon-btn" title="切换主题" aria-label="切换主题" onClick={()=>setTheme(t=>t==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button></div></header>
    <main className="content">
      {health==='offline'&&<div className="connection-banner"><AlertCircle size={17}/><span>后端未连接，模拟与实验数据暂不可用。</span><button onClick={()=>{void refresh();void reload();}}>重新连接</button></div>}
      {page==='overview'&&<Overview go={go} load={load} presets={presets}/>}
      {page==='simulator'&&<Simulator config={config} setConfig={setConfig}/>}
      {page==='comparison'&&<ComparisonPage config={config} setConfig={setConfig}/>}
      {page==='experiments'&&<Experiments presets={presets} load={load} reload={()=>void reload()} error={presetError}/>}
      {page==='documentation'&&<Documentation/>}
      <footer><span>PageLab · Interactive Operating Systems Laboratory</span><span>CPU-only · Deterministic simulation</span></footer>
    </main></div>
  </div>;
}
