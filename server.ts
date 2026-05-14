import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import archiver from "archiver";
import * as fs from "fs";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Endpoint to download the entire polyglot_2400_lessons directory as a ZIP file
  app.get("/api/export-lessons", (req, res) => {
    const outputDir = path.join(process.cwd(), 'polyglot_2400_lessons');
    
    if (!fs.existsSync(outputDir)) {
      return res.status(404).json({ error: "The polyglot_2400_lessons directory does not exist yet. Please run the generation script first." });
    }

    // Set the headers to force download as a zip
    res.attachment('polyglot_2400_lessons.zip');
    
    const archive = archiver('zip', {
      zlib: { level: 9 } // Sets the compression level.
    });

    // Handle warning/error events
    archive.on('warning', function(err) {
      if (err.code === 'ENOENT') {
        console.warn('Archiver warning:', err);
      } else {
        throw err;
      }
    });

    archive.on('error', function(err) {
      console.error('Archiver error:', err);
      res.status(500).send({error: err.message});
    });

    // Pipe archive data to the response
    archive.pipe(res);

    // Append files from the directory
    archive.directory(outputDir, false);

    // Finalize the archive (this tells archiver we are done appending files)
    archive.finalize();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
