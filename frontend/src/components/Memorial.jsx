import React, { useState } from 'react'
import sydney from '../assets/sydney.jpg'

export default function Memorial() {
  let [visible, setVisible] = useState(true)
  return (
    <div>
      <div className='bg-gray-50 shadow-xl p-5 rounded-2xl space-y-3'>
        <h1 className='font-bold text-2xl'>Upload Memorial & Event Highlight Photos</h1>
        <div className='flex gap-5'>
          <input type="text" placeholder='Photo caption' className='flex-6 border-gray-500 border-1 rounded-2xl p-2 shadow-2xl'/>
          <label className='flex gap-3 p-2 flex-3 border-gray-500 border-1 rounded-2xl shadow-2xl cursor-pointer'><input type="file" accept='image/*' className='hidden'/><img src="/gallery.svg" alt="" />Choose Photo</label>
        </div>
        <button className='block ml-auto bg-blue-500 p-2 rounded-2xl text-white cursor-pointer'>Upload</button>
      </div>
      <div className='grid grid-cols-3 gap-5 mt-5 mb-5'>
        {[1,2,3].map(item => (
          <div className='bg-gray-100 rounded-2xl' key={item}>
            <img src={sydney} alt="" className='rounded-2xl'/>
            <div className='flex justify-between p-3 items-center'>
              <p className='text-sm'>Ceremony</p>
              <button className={visible ? 'flex gap-2 bg-green-100 p-2 cursor-pointer rounded-2xl text-green-400 text-sm' : 'flex gap-2 bg-red-100 p-2 cursor-pointer rounded-2xl text-gray-400 text-sm'} onClick={() => setVisible(!visible)}><img src={visible ? '/visibility.svg' : '/visibility_off.svg'} alt="" />{visible ? "Visible" : "Hidden"}</button>
            </div>
          </div>
        ))}
        
      </div>
    </div>
  )
}
