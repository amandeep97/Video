import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Creator from './pages/Creator.jsx';
import AlgorithmCracker from './pages/AlgorithmCracker.jsx';
import TrendIntelligence from './pages/TrendIntelligence.jsx';
import VideoEditor from './pages/VideoEditor.jsx';
import ContentAlchemy from './pages/ContentAlchemy.jsx';
import ScriptLab from './pages/ScriptLab.jsx';
import ChannelLauncher from './pages/ChannelLauncher.jsx';
import GrowthTools from './pages/GrowthTools.jsx';
import InstaInsights from './pages/InstaInsights.jsx';
import YouTubeStudio from './pages/YouTubeStudio.jsx';
import Producer from './pages/Producer.jsx';
import Library from './pages/Library.jsx';
import Today from './pages/Today.jsx';
import Make from './pages/Make.jsx';
import Market from './pages/Market.jsx';
import ChartGame from './pages/ChartGame.jsx';
import Shorts from './pages/Shorts.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Today />} />
      <Route path="/classic" element={<Home />} />
      <Route path="/make/:id" element={<Make />} />
      <Route path="/create" element={<Creator />} />
      <Route path="/viral" element={<AlgorithmCracker />} />
      <Route path="/trends" element={<TrendIntelligence />} />
      <Route path="/editor" element={<VideoEditor />} />
      <Route path="/alchemy" element={<ContentAlchemy />} />
      <Route path="/scriptlab" element={<ScriptLab />} />
      <Route path="/launch" element={<ChannelLauncher />} />
      <Route path="/tools" element={<GrowthTools />} />
      <Route path="/insights" element={<InstaInsights />} />
      <Route path="/youtube" element={<YouTubeStudio />} />
      <Route path="/producer" element={<Producer />} />
      <Route path="/library" element={<Library />} />
      <Route path="/market" element={<Market />} />
      <Route path="/game" element={<ChartGame />} />
      <Route path="/shorts" element={<Shorts />} />
    </Routes>
  );
}
