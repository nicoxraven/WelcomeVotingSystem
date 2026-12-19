import React from 'react'
import { Link } from 'react-router-dom'

export default function BallotInfo({selectedSection, setSelectedSection}) {
  return (
    <div className='space-y-5 border-gray-300 shadow-gray-500 w-full border-2 mt-4 p-3 rounded-2xl'>
        <h1 className='text-2xl font-bold'>Your Ballot(2 Left)</h1>
        <div className='flex w-full space-x-3'>
            <Link to='/vote' onClick={() => setSelectedSection('king')} className='flex bg-blue-100 cursor-pointer rounded-xl p-3 w-full items-center justify-between border-2 border-gray-400'>
                <div>
                    <h3 className='text-gray-500 font-bold'>King</h3>
                    <p className='font-bold'>Tap to Vote</p>
                </div>
                <img src="/forward.svg" alt="" />
            </Link>
            <Link to='/vote' onClick={() => setSelectedSection('queen')} className='flex bg-blue-100 cursor-pointer p-3 rounded-xl w-full items-center justify-between border-2 border-gray-400'>
                <div>
                    <h3 className='text-gray-500 font-bold'>Queen</h3>
                    <p className='font-bold'>Tap to Vote</p>
                </div>
                <img src="/forward.svg" alt="" />
            </Link>
        </div>
    </div>
  )
}
