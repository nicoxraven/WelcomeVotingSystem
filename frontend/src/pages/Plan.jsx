import React, { useState } from 'react'
import Item from '../components/Item'

export default function Plan() {

    let [status, setStatus] = useState('check')
    let [taskSelected, setTaskSelected] = useState(true)
  return (
    <div className='mt-5'>
        <div className='flex w-full items-center justify-between mb-5'>
            <h1 className='text-xl font-bold'>Event Schedule</h1>
            <p className='bg-blue-100 py-1 rounded-full font-bold px-2'>Dec 2026</p>
        </div>
        {[1,2,3,4,5,6,7].map((item) => (
            <Item key={item} status={status} taskSelected={taskSelected}/>
        ))}
        
    </div>
  )
}
