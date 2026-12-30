import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import LoadingSpinner from './components/LoadingSpinner/LoadingSpinner';

const Home = lazy(() => import('./pages/Home'));
const Missions = lazy(() => import('./pages/Missions'));
const MissionDetail = lazy(() => import('./pages/MissionDetail'));
const Astronauts = lazy(() => import('./pages/Astronauts'));
const AstronautDetail = lazy(() => import('./pages/AstronautDetail'));
const CelestialBodies = lazy(() => import('./pages/CelestialBodies'));
const CelestialBodyDetail = lazy(() => import('./pages/CelestialBodyDetail'));
const TimelinePage = lazy(() => import('./pages/TimelinePage'));
const SolarSystemPage = lazy(() => import('./pages/SolarSystemPage'));
const Launches = lazy(() => import('./pages/Launches'));
const EarthLive = lazy(() => import('./pages/EarthLive'));
const Search = lazy(() => import('./pages/Search'));
const MarsRover = lazy(() => import('./pages/MarsRover'));
const Asteroids = lazy(() => import('./pages/Asteroids'));
const APODGallery = lazy(() => import('./pages/APODGallery'));
const ISSTracker = lazy(() => import('./pages/ISSTracker'));
const SpaceWeather = lazy(() => import('./pages/SpaceWeather'));
const Exoplanets = lazy(() => import('./pages/Exoplanets'));
const Credits = lazy(() => import('./pages/Credits'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteFallback() {
  return (
    <div className="route-loading">
      <LoadingSpinner message="Initializing module..." />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route
            index
            element={
              <Suspense fallback={<RouteFallback />}>
                <Home />
              </Suspense>
            }
          />
          <Route
            path="missions"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Missions />
              </Suspense>
            }
          />
          <Route
            path="missions/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MissionDetail />
              </Suspense>
            }
          />
          <Route
            path="astronauts"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Astronauts />
              </Suspense>
            }
          />
          <Route
            path="astronauts/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AstronautDetail />
              </Suspense>
            }
          />
          <Route
            path="celestial-bodies"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CelestialBodies />
              </Suspense>
            }
          />
          <Route
            path="celestial-bodies/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CelestialBodyDetail />
              </Suspense>
            }
          />
          <Route
            path="timeline"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TimelinePage />
              </Suspense>
            }
          />
          <Route
            path="solar-system"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SolarSystemPage />
              </Suspense>
            }
          />
          <Route
            path="launches"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Launches />
              </Suspense>
            }
          />
          <Route
            path="earth"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EarthLive />
              </Suspense>
            }
          />
          <Route
            path="search"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Search />
              </Suspense>
            }
          />
          <Route
            path="mars-rover"
            element={
              <Suspense fallback={<RouteFallback />}>
                <MarsRover />
              </Suspense>
            }
          />
          <Route
            path="asteroids"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Asteroids />
              </Suspense>
            }
          />
          <Route
            path="apod-gallery"
            element={
              <Suspense fallback={<RouteFallback />}>
                <APODGallery />
              </Suspense>
            }
          />
          <Route
            path="iss-tracker"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ISSTracker />
              </Suspense>
            }
          />
          <Route
            path="space-weather"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SpaceWeather />
              </Suspense>
            }
          />
          <Route
            path="exoplanets"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Exoplanets />
              </Suspense>
            }
          />
          <Route
            path="credits"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Credits />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <Suspense fallback={<RouteFallback />}>
                <NotFound />
              </Suspense>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
