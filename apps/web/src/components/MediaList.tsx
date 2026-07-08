import React, { useEffect, useState } from "react";
import { supabase } from "../config/supabase";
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
    const { data, error } = await supabase
      .from('media')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      console.error(error);
      return;
    }
    const formatted = (data || []).map((d: any) => ({
      id: d.id,
      url: d.url,
      type: d.type,
      name: d.file_name || 'Untitled',
    })) as MediaItem[];
    setMediaList(formatted);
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
