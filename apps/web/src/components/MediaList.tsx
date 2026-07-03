import React, { useEffect, useState } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "../config/firebase";
import "./VideoUpload.css";
import VideoPlayer from "./VideoPlayer";

interface MediaItem {
  id: string;
  url: string;
  type: string;
  name: string;
}

const MediaList: React.FC = () => {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);

  const fetchMedia = async () => {
    const q = query(collection(db, "mediaFiles"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as MediaItem[];
    setMediaList(data);
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  return (
    <div className="upload-list">
      <h2 className="page-title" style={{ fontSize: 24, marginTop: 40 }}>
        📂 Uploaded Media
      </h2>

      {mediaList.length === 0 && <p>No media uploaded yet.</p>}

      {mediaList.map((media) => (
        <div className="upload-item" key={media.id}>
          <p><strong>{media.name}</strong></p>
          {media.type === "video" ? (
            <VideoPlayer src={media.url} controls className="w-full rounded-md" />
          ) : media.type === "audio" ? (
            <audio src={media.url} controls />
          ) : (
            <img src={media.url} alt={media.name} className="w-full rounded-md" />
          )}
        </div>
      ))}
    </div>
  );
};

export default MediaList;
