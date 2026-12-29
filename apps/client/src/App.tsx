import { useMediaQuery } from "@mui/material";
import { ThemeProvider } from "@mui/system";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useSelector } from "react-redux";
import {
  BrowserRouter,
  Navigate,
  Routes,
  Route,
  useLocation,
  useNavigationType,
} from "react-router-dom";

import Layout from "./components/Layout";
import Message from "./components/Message";
import PlaylistDialog from "./components/PlaylistDialog";
import PrivateRoute from "./components/PrivateRoute";
import SpotifyAuthRefreshDialog from "./components/SpotifyAuthRefreshDialog";
import Wrapper from "./components/Wrapper";
import Login from "./scenes/Account/Login";
import AlbumStats from "./scenes/AlbumStats";
import AlbumSongs from "./scenes/AlbumStats/AlbumSongs";
import ArtistStats from "./scenes/ArtistStats";
import ArtistTops from "./scenes/ArtistStats/ArtistTops";
import Benchmarks from "./scenes/Benchmarks";
import Affinity from "./scenes/Collaborative/Affinity";
import CollaborativeAlbums from "./scenes/Collaborative/Affinity/Albums";
import CollaborativeArtists from "./scenes/Collaborative/Affinity/Artists";
import CollaborativeSongs from "./scenes/Collaborative/Affinity/Songs";
import Discoveries from "./scenes/Discoveries";
import DiscoveryList from "./scenes/Discoveries/DiscoveryList";
import ApiEndpointSetToFrontend from "./scenes/Error/ApiEndpointSetToFrontend";
import NotFound from "./scenes/Error/NotFound";
import RegistrationsDisabled from "./scenes/Error/RegistrationsDisabled";
import Habits from "./scenes/Habits";
import HabitsList from "./scenes/Habits/HabitsList";
import HistoryPage from "./scenes/History";
import Home from "./scenes/Home";
import ItemHistory from "./scenes/ItemHistory";
import Logout from "./scenes/Logout";
import OnThisDayPage from "./scenes/OnThisDay";
import Recap from "./scenes/Recap";
import RecapChanges from "./scenes/Recap/RecapChanges";
import RecapDiscoveries from "./scenes/Recap/RecapDiscoveries";
import RecapHooked from "./scenes/Recap/RecapHooked";
import RecapReleases from "./scenes/Recap/RecapReleases";
import Settings from "./scenes/Settings";
import Story from "./scenes/Story";
import StoryList from "./scenes/Story/StoryList";
import Taste from "./scenes/Taste";
import TasteList from "./scenes/Taste/TasteList";
import Albums from "./scenes/Tops/Albums";
import Artists from "./scenes/Tops/Artists";
import Songs from "./scenes/Tops/Songs";
import TrackStats from "./scenes/TrackStats";
import WorldMap from "./scenes/WorldMap";
import CountryArtists from "./scenes/WorldMap/CountryArtists";
import { useDetectPointerType } from "./services/pointer";
import { selectDarkMode } from "./services/redux/modules/user/selector";
import { ShortcutsContextProvider } from "./services/shortcuts";
import { useTheme } from "./services/theme";

import "./App.css";

function App() {
  const dark = useSelector(selectDarkMode);
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = useTheme();

  useDetectPointerType();

  useEffect(() => {
    const vars =
      dark === "dark" || (dark === "follow" && prefersDarkMode)
        ? "dark-vars"
        : "light-vars";
    document.body.setAttribute("class", vars);
  }, [dark, prefersDarkMode]);

  return (
    <ShortcutsContextProvider>
      <ThemeProvider theme={theme}>
        <div className="app">
          <BrowserRouter>
            <ScrollToTop />
            <Wrapper />
            <Message />
            <PlaylistDialog />
            <SpotifyAuthRefreshDialog />
            <Layout>
              <Routes>
                <Route
                  path="/"
                  element={
                    <PrivateRoute>
                      <Home />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/history"
                  element={
                    <PrivateRoute>
                      <HistoryPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/on-this-day"
                  element={
                    <PrivateRoute>
                      <OnThisDayPage />
                    </PrivateRoute>
                  }
                />
                {/* "All stats" was split into Habits and Taste, and the
                    longest sessions moved into Habits */}
                <Route path="/all" element={<HabitsRedirect />} />
                <Route path="/sessions" element={<HabitsRedirect />} />
                <Route
                  path="/taste"
                  element={
                    <PrivateRoute>
                      <Taste />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/taste/:list"
                  element={
                    <PrivateRoute>
                      <TasteList />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/habits"
                  element={
                    <PrivateRoute>
                      <Habits />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/habits/:list"
                  element={
                    <PrivateRoute>
                      <HabitsList />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/discoveries"
                  element={
                    <PrivateRoute>
                      <Discoveries />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/discoveries/:list"
                  element={
                    <PrivateRoute>
                      <DiscoveryList />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/world-map"
                  element={
                    <PrivateRoute>
                      <WorldMap />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/world-map/artists"
                  element={
                    <PrivateRoute>
                      <CountryArtists />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/story"
                  element={
                    <PrivateRoute>
                      <Story />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/story/:list"
                  element={
                    <PrivateRoute>
                      <StoryList />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/recap"
                  element={
                    <PrivateRoute>
                      <Recap />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/recap/changes"
                  element={
                    <PrivateRoute>
                      <RecapChanges />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/recap/discoveries"
                  element={
                    <PrivateRoute>
                      <RecapDiscoveries />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/recap/releases"
                  element={
                    <PrivateRoute>
                      <RecapReleases />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/recap/hooked"
                  element={
                    <PrivateRoute>
                      <RecapHooked />
                    </PrivateRoute>
                  }
                />
                <Route path="logout" element={<Logout />} />
                <Route path="login" element={<Login />} />
                <Route
                  path="/registrations-disabled"
                  element={<RegistrationsDisabled />}
                />
                <Route
                  path="/oauth/spotify" // Error page when someone accidentally configures their API_ENDPOINT to point to the frontend instead of the backend
                  element={<ApiEndpointSetToFrontend />}
                />
                <Route
                  path="/top/songs"
                  element={
                    <PrivateRoute>
                      <Songs />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/top/albums"
                  element={
                    <PrivateRoute>
                      <Albums />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/top/artists"
                  element={
                    <PrivateRoute>
                      <Artists />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/collaborative/affinity"
                  element={
                    <PrivateRoute noGuests>
                      <Affinity />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/collaborative/top/songs/:mode"
                  element={
                    <PrivateRoute noGuests>
                      <CollaborativeSongs />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/collaborative/top/albums/:mode"
                  element={
                    <PrivateRoute noGuests>
                      <CollaborativeAlbums />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/collaborative/top/artists/:mode"
                  element={
                    <PrivateRoute noGuests>
                      <CollaborativeArtists />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/artist/:id"
                  element={
                    <PrivateRoute>
                      <ArtistStats />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/album/:id"
                  element={
                    <PrivateRoute>
                      <AlbumStats />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/song/:id"
                  element={
                    <PrivateRoute>
                      <TrackStats />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/artist/:id/top"
                  element={
                    <PrivateRoute>
                      <ArtistTops />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/artist/:id/history"
                  element={
                    <PrivateRoute>
                      <ItemHistory type="artist" />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/album/:id/songs"
                  element={
                    <PrivateRoute>
                      <AlbumSongs />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/album/:id/history"
                  element={
                    <PrivateRoute>
                      <ItemHistory type="album" />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/song/:id/history"
                  element={
                    <PrivateRoute>
                      <ItemHistory type="track" />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/settings/*"
                  element={
                    <PrivateRoute>
                      <Settings />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/benchmarks"
                  element={
                    <PrivateRoute>
                      <Benchmarks />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="*"
                  element={
                    <PrivateRoute>
                      <NotFound />
                    </PrivateRoute>
                  }
                />
              </Routes>
            </Layout>
          </BrowserRouter>
        </div>
      </ThemeProvider>
    </ShortcutsContextProvider>
  );
}

export default App;

// Keeps the query, shared links carry the period in it
function HabitsRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/habits${search}`} replace />;
}

// BrowserRouter never resets the scroll, so a new page would open at the
// previous page's offset. Back/forward is left to the browser's own restore.
// Only a pathname change counts: Wrapper rewrites the query with REPLACE right
// after a back navigation, which must not reset it either.
function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastPathname = useRef(pathname);
  useLayoutEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);
  return null;
}
