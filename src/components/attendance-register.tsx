"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
type Status = "present" | "absent" | "late" | "excused";
type ClassItem = { id:string; name:string; stream:string|null; grade:string; year:string };
type Learner = { studentId:string; admissionNumber:string; fullName:string; status:Status|null; note:string };
type Data = { error?:string; classes?:ClassItem[]; selectedClassId?:string; students?:Learner[] };
const statuses:Status[]=["present","absent","late","excused"];
export default function AttendanceRegister({schoolName,today}:{schoolName:string;today:string}) {
 const [date,setDate]=useState(today),[classId,setClassId]=useState(""),[classes,setClasses]=useState<ClassItem[]>([]),[learners,setLearners]=useState<Learner[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const counts=useMemo(()=>({present:learners.filter(x=>x.status==="present").length,absent:learners.filter(x=>x.status==="absent").length,late:learners.filter(x=>x.status==="late").length,excused:learners.filter(x=>x.status==="excused").length,unmarked:learners.filter(x=>!x.status).length}),[learners]);
 async function load(d=date,c=classId) {
  setLoading(true);setError("");setNotice("");
  try { const r=await fetch("/api/attendance?date="+encodeURIComponent(d)+"&classId="+encodeURIComponent(c),{cache:"no-store",signal:AbortSignal.timeout(30000)});const data:Data=await r.json();if(!r.ok)throw new Error(data.error||"Could not load register.");setClasses(data.classes||[]);setClassId(data.selectedClassId||"");setLearners(data.students||[]); }
  catch(e){setError(e instanceof Error?e.message:"Could not load register.");}finally{setLoading(false);}
 }
 useEffect(()=>{void load(today,"");},[today]);
 function change(id:string,patch:Partial<Learner>){setLearners(rows=>rows.map(x=>x.studentId===id?{...x,...patch}:x));}
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  if(!classId||!learners.length){setError("Choose a class with active learners.");setBusy(false);return;}
  if(counts.unmarked){setError("Mark every learner before saving.");setBusy(false);return;}
  try{const r=await fetch("/api/attendance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date,classId,records:learners.map(x=>({studentId:x.studentId,status:x.status,note:x.note}))}),signal:AbortSignal.timeout(30000)});const data=await r.json();if(!r.ok)throw new Error(data.error||"Could not save attendance.");setNotice("Attendance saved for "+data.saved+" learners.");await load(date,classId);}
  catch(e){setError(e instanceof Error?e.message:"Could not save attendance.");}finally{setBusy(false);}
 }
 const rate=learners.length?Math.round((counts.present+counts.late)/learners.length*100):0;
 return <div className="academic-layout">
  <div className="academic-topline"><div><strong>{schoolName}</strong><span>Daily attendance register</span></div><div className="academic-counts"><span>{learners.length} learners</span><span>{learners.length-counts.unmarked} marked</span></div></div>
  <div className="attendance-filters"><label>Date<input type="date" value={date} onChange={e=>{setDate(e.target.value);void load(e.target.value,classId);}}/></label><label>Class<select value={classId} onChange={e=>{setClassId(e.target.value);void load(date,e.target.value);}}><option value="">Choose class</option>{classes.map(x=><option key={x.id} value={x.id}>{x.grade} {x.name}{x.stream?" · "+x.stream:""} ({x.year})</option>)}</select></label><button type="button" className="secondary-button" disabled={loading||!learners.length} onClick={()=>setLearners(rows=>rows.map(x=>({...x,status:"present"})))}>Mark all present</button></div>
  <div className="attendance-summary">{(["present","absent","late","excused"] as const).map(x=><div key={x}><span>{x[0].toUpperCase()+x.slice(1)}</span><strong>{counts[x]}</strong></div>)}<div><span>Attendance rate</span><strong>{rate}%</strong></div></div>
  {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p className="form-success" role="status">{notice}</p>}
  {loading?<div className="empty-state">Loading register…</div>:!learners.length?<div className="empty-state">{classes.length?"No active learners are enrolled in this class yet.":"Set up an academic year, classes and learner enrolments first."}</div>:
  <form className="attendance-register" onSubmit={save}><div className="attendance-register-heading"><div><strong>{learners.length} learners</strong><span>Select one status for each learner.</span></div><button className="primary-button" disabled={busy||counts.unmarked>0}>{busy?"Saving…":"Save attendance"}</button></div>
   {learners.map((x,i)=><article className="attendance-row" key={x.studentId}><div className="attendance-learner"><span>{i+1}</span><div><strong>{x.fullName}</strong><small>{x.admissionNumber}</small></div></div><div className="attendance-statuses">{statuses.map(s=><button type="button" key={s} aria-pressed={x.status===s} className={"attendance-choice "+(x.status===s?"selected "+s:"")} onClick={()=>change(x.studentId,{status:s})}>{s[0].toUpperCase()+s.slice(1)}</button>)}</div><input className="attendance-note" maxLength={500} value={x.note} onChange={e=>change(x.studentId,{note:e.target.value})} placeholder="Optional note / reason" aria-label={"Note for "+x.fullName}/></article>)}
   <div className="attendance-register-footer"><span>{counts.unmarked?counts.unmarked+" learners still need a status.":"All learners marked."}</span><button className="primary-button" disabled={busy||counts.unmarked>0}>{busy?"Saving…":"Save attendance"}</button></div>
  </form>}
 </div>;
}
