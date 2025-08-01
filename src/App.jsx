// import React from 'react'
import LoanAprSimulator from "./components/LoanAprSimulator";
import LoanCalculator from "./components/LoanCalculator";
import LoanAprSimulatorWithChart from "./components/loanAprSimulatorWithChart";
import { BrowserRouter, Routes, Route } from "react-router";
import Navbar from "./components/navbar";

const App = () => {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/" element={<LoanCalculator />} />
        <Route path="/simulator" element={<LoanAprSimulator />} />
        <Route path="/simulator_with_chart" element={<LoanAprSimulatorWithChart />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
