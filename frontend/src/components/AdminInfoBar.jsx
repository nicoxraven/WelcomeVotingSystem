import React, { useState } from 'react'
import { NavLink } from 'react-router-dom'
import StageQueue from './StageQueue'
import LiveResults from './LiveResults'
import UploadNominee from './UploadNominee'
import Memorial from './Memorial'

export default function AdminInfoBar() {
  let [state, setState] = useState("stage")
  let [admin, setAdmin] = useState(true) 
  return (
    <div>
      <div className='w-full flex gap-2 mt-5'>
        <div onClick={() => setState('stage')} className={state== 'stage' ? 'bg-blue-300 w-full active:bg-blue-300 p-3 rounded-2xl cursor-pointer' : 'w-full active:bg-blue-300 bg-gray-100 p-3 rounded-2xl cursor-pointer'}><img src="" alt="" />Live Stage & Plan</div>
        <div onClick={() => setState('candidates')} className={state== 'candidates' ? 'bg-blue-300 w-full active:bg-blue-300 p-3 rounded-2xl cursor-pointer' : 'w-full active:bg-blue-300 bg-gray-100 p-3 rounded-2xl cursor-pointer'}><img src="" alt="" />King & Queen</div>
        <div onClick={() => setState('memorial')} className={state== 'memorial' ? 'bg-blue-300 w-full active:bg-blue-300 p-3 rounded-2xl cursor-pointer' : 'w-full active:bg-blue-300 bg-gray-100 p-3 rounded-2xl cursor-pointer'}><img src="" alt="" />Memorial Photos</div>
        <div onClick={() => setState('live')} className={state== 'live' ? 'bg-blue-300 w-full active:bg-blue-300 p-3 rounded-2xl cursor-pointer' : 'w-full active:bg-blue-300 bg-gray-100 p-3 rounded-2xl cursor-pointer'}><img src="" alt="" />Live Results</div>
      </div>
        <div className='mt-5'>
          {state && state === "stage" ? <StageQueue admin={admin}/> : state === "candidates" ? <UploadNominee/> : state === "memorial" ? <Memorial/> : <LiveResults/>}
        </div>
    </div>
  )
}
