import { createBrowserRouter } from "react-router-dom";
import App from "../App";
import Vote from "../pages/Vote";
import Plan from "../pages/Plan";
import Gallery from "../pages/Gallery";
import Home from "../pages/Home";
import PassCode from "../pages/PassCode";
import Login from "../pages/Login";
import AdminInfoBar from "../components/AdminInfoBar";
import StageQueue from "../components/StageQueue";
import UploadNominee from "../components/UploadNominee";
import DetailPhotos from "../components/DetailPhotos";

const router = createBrowserRouter([{
    path : "/",
    element : <App/>,
    children : [
        {
            path : "/",
            element : <Home/>
        },
        {
            path : "/vote",
            element : <Vote/>
        },
        {
            path : "/plan",
            element : <Plan/>
        },
        {
            path : "/gallery",
            element : <Gallery/>
        },
        {
            path : "/pass-code",
            element : <PassCode/>
        },
        {
            path : "/login",
            element : <Login/>
        },
        {
            path : "/admin",
            element : <AdminInfoBar/>
        },
        {
            path : "/stage",
            element : <StageQueue/>
        },
        {
            path : "/upload",
            element : <UploadNominee/>
        },
        {
            path : "/detail",
            element : <DetailPhotos/>
        }
    ]
}])

export default router