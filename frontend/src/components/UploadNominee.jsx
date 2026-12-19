import React, { useState } from 'react'
import sydney from '../assets/sydney.jpg'

export default function UploadNominee() {
    let [addNominee, setAddNominee] = useState(false)
  return (
    <div className='mt-5 space-y-5'>
        <div className='flex items-center justify-between mb-5'>
            <div className='flex rounded-2xl bg-slate-200/80 p-1.5 sm:w-auto sm:min-w-[320px] gap-3'>
                <p className='bg-white p-2 rounded-2xl'>King Nominees (3)</p>
                <p className='bg-white p-2 rounded-2xl'>Queen Nominees (3)</p>
            </div>
            <div onClick={() => setAddNominee(!addNominee)} className='bg-blue-400 p-2 rounded-2xl font-bold flex gap-1 cursor-pointer'>
                <img src="/add.svg" alt="" />
                <p className='text-white'>Add Nominee (3 Photos)</p>
            </div>
        </div>
        {
            addNominee && 
            <div className='relative space-y-3 mb-15'>
                <div className='flex items-center justify-between'>
                    <h1 className='text-2xl font-bold'>New Nominee (Require 3 photos)</h1>
                    <button onClick={() => setAddNominee(false)} className='bg-gray-100 rounded-full p-2 cursor-pointer hover:text-red-400'>X</button>
                </div>
                <div className='grid grid-cols-4 gap-5'>
                    <select className='border-blue-200 border-1 shadow-xl rounded-xl py-1 text-gray-600 px-2 bg-blue-50 outline-none'>
                        <option value="king">King</option>
                        <option value="queen">Queen</option>
                    </select>
                    <input type="text" className='border-blue-200 border-1 shadow-xl rounded-xl py-1 text-gray-600 px-2 bg-blue-50 outline-none' placeholder='Full Name'/>
                    <select className='border-blue-200 border-1 shadow-xl rounded-xl py-1 text-gray-600 px-2 bg-blue-50 outline-none'>
                        <option value="section-A">Section A</option>
                        <option value="section-B">Section B</option>
                    </select>
                    <input type="text" className='border-blue-200 border-1 shadow-xl rounded-xl py-1 text-gray-600 px-2 bg-blue-50 outline-none' placeholder='Hobby'/>
                </div>
                <div className='grid grid-cols-3 gap-5'>
                    {[1, 2, 3].map((item) => (
                    <div
                        key={item}
                        className='relative group rounded-2xl overflow-hidden border-2 border-transparent hover:border-dotted hover:border-blue-400'
                        >
                        <img
                            src={sydney}
                            className='w-full rounded-2xl transition duration-200 group-hover:blur-xs group-hover:brightness-75'
                        />
                        <label className='absolute inset-0 flex items-center justify-center bg-black/20 opacity-0.4 group-hover:opacity-100 transition duration-200 cursor-pointer'>
                            <input type="file" accept="image/*" className='hidden' />
                            <img src='/upload.svg' className='w-10 h-10' />
                        </label>
                    </div>
                    ))}
                </div>


                <button className='bg-blue-300 text-white p-2 cursor-pointer rounded-2xl font-bold absolute right-0 bottom-0.1'>Save Nominee & 3 Photos</button>
            </div>
        }
        {[1,2,3,4,5,6,7,8,9,1,2,3].map((item) => (
            <div className=' bg-white border-gray-100 shadow-2xl p-3 rounded-2xl'>
                <div className='flex justify-between'>
                    <div className='flex gap-3 items-center'>
                        <p className='bg-blue-300 px-3 py-1 rounded-2xl font-bold'>#01</p>
                        <div>
                            <p>Bar Nyar</p>
                            <p>CS.Student</p>
                        </div>
                    </div>
                    <button className='cursor-pointer'><img src="/delete.svg" alt="" /></button>
                </div>
                <div className='w-full grid grid-cols-3 gap-3 mt-3'>
                    {[1,2,3].map((item) => (
                        <img src={sydney} className='rounded-2xl'/>
                    ))}
                </div>
            </div>

        ))}
        
    </div>
  )
}
