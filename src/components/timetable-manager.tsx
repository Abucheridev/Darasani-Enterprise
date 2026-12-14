"use client";

import { useEffect, useState, type FormEvent } from "react";

type Entry = { id:string; weekday:number; startTime:string; endTime:string; room:string|null; classId:string; className:string; stream:string|null; grade:string; subjectId:string; subject:string; teacherProfileId:string|null; teacher:string|null; academicYear:string; academicYearId:string };
type Option = { classId:string; className:string; stream:string|null; grade:string; academicYearId:string; academicYear:string; subjectId:string; subject:string; teacherProfileId:string|null; teacher:string|null };
const days = ["Monday","Tuesday","Wednesday","Thursday","Friday"];

export default function TimetableManager() {
  const [entries,setEntries]=useState<Entry[]>([]);
  const [options,setOptions]=useState<Option[]>([]);
  const [canManage,setCanManage]=useState(false);
  const [classId,setClassId]=useState("");
  const [subjectId,setSubjectId]=useState("");
  const [weekday,setWeekday]=useState("1");
  const [startTime,setStartTime]=useState("08:00");
  const [endTime,setEndTime]=useState("08:40");
  const [room,setRoom]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  async function load() {
    const response=await fetch("/api/timetable",{cache:"no-store"});
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||"Could not load timetable.");
    setEntries(data.entries||[]); setOptions(data.options||[]); setCanManage(Boolean(data.canManage));
    if(!classId && data.options?.length) setClassId(data.options[0].classId);
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  const classOptions=[...new Map(options.map(x=>[x.classId,x])).values()];
  const subjectOptions=options.filter(x=>x.classId===classId);
  async function submit(e:FormEvent) {
    e.preventDefault();setBusy(true);setError("");setNotice("");
    try {
      const response=await fetch("/api/timetable",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({classId,subjectId,teacherProfileId:subjectOptions.find(x=>x.subjectId===subjectId)?.teacherProfileId||null,weekday:Number(weekday),startTime,endTime,room}),signal:AbortSignal.timeout(30000)});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save lesson.");
      await load();setNotice("Lesson added to the timetable.");
    } catch(e){setError(e instanceof Error?e.message:"Could not save lesson.");}
    finally{setBusy(false);}
  }
  async function remove(id:string) {
    if(!window.confirm("Remove this lesson from the timetable?"))return;
    setError("");setNotice("");
    const response=await fetch("/api/timetable",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"delete",id})});
    const data=await response.json();if(!response.ok){setError(data.error||"Could not remove lesson.");return;}
    await load();setNotice("Lesson removed.");
  }
  return <div className="timetable-workspace">
    {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p className="form-success" role="status">{notice}</p>}
    {canManage&&<form className="admin-form-panel timetable-form" onSubmit={submit}>
      <div className="panel-heading"><span className="eyebrow">Schedule planning</span><h2>Add a lesson</h2><p>Only class-subject allocations already configured in Curriculum & Subjects are available. Conflicts are checked before saving.</p></div>
      <label>Class<select required value={classId} onChange={e=>{setClassId(e.target.value);setSubjectId("");}}><option value="">Choose class</option>{classOptions.map(x=><option key={x.classId} value={x.classId}>{x.grade} {x.className}{x.stream?" · "+x.stream:""} · {x.academicYear}</option>)}</select></label>
      <label>Subject and allocated teacher<select required value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">Choose subject</option>{subjectOptions.map(x=><option key={x.subjectId} value={x.subjectId}>{x.subject}{x.teacher?" — "+x.teacher:" — Teacher not allocated"}</option>)}</select></label>
      <div className="form-two"><label>Day<select value={weekday} onChange={e=>setWeekday(e.target.value)}>{days.map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label><label>Room (optional)<input maxLength={80} value={room} onChange={e=>setRoom(e.target.value)} placeholder="e.g. Room 4 / Lab 2"/></label></div>
      <div className="form-two"><label>Starts<input type="time" required value={startTime} onChange={e=>setStartTime(e.target.value)}/></label><label>Ends<input type="time" required value={endTime} onChange={e=>setEndTime(e.target.value)}/></label></div>
      <button className="primary-button" disabled={busy||!classId||!subjectId}>{busy?"Saving…":"Add to timetable"}</button>
    </form>}
    <section className="timetable-list"><div className="panel-heading"><span className="eyebrow">Weekly schedule</span><h2>{canManage?"School timetable":"My timetable"}</h2><p>{canManage?"All scheduled lessons for your school.":"Your scheduled lessons, based on your school allocation."}</p></div>
      {days.map((day,i)=>{const items=entries.filter(x=>x.weekday===i+1);return <div className="timetable-day" key={day}><h3>{day}</h3>{items.length?items.map(x=><article className="timetable-entry" key={x.id}><div className="timetable-time">{x.startTime}–{x.endTime}</div><div><strong>{x.subject}</strong><p>{x.grade} {x.className}{x.stream?" · "+x.stream:""}</p><small>{x.teacher||"Teacher not allocated"}{x.room?" · "+x.room:""}</small></div>{canManage&&<button type="button" className="text-action" onClick={()=>remove(x.id)}>Remove</button>}</article>):<p className="timetable-empty">No lessons scheduled.</p>}</div>})}
      {!entries.length&&<p className="empty-state">No timetable entries are available yet.</p>}
    </section>
  </div>;
}
