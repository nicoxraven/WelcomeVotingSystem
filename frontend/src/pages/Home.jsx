import EventView from '../components/EventView'
import BallotInfo from '../components/BallotInfo'
import EventPlans from '../components/EventPlans'
import { useState } from 'react';

export default function Home() {
  
  return (
    <div>
        <EventView/>
        <BallotInfo/>
        <EventPlans/>
    </div>
  )
}
