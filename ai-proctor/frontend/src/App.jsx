import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home.jsx';
import CandidatePage from './pages/CandidatePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/interview/:sessionId" element={<CandidatePage />} />
                <Route path="/dashboard/:sessionId" element={<DashboardPage />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
