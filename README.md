# 🌱 CarbonWise

CarbonWise is a modern, responsive, and visually stunning web application designed to help individuals calculate, track, and reduce their carbon footprint. Through interactive calculations, personalized tips, and sustainability challenges, CarbonWise empowers users to take active, measurable steps toward a greener future.

Live deployment: **[https://carbonwise-422153659564.us-central1.run.app](https://carbonwise-422153659564.us-central1.run.app)**

---

## 🚀 Key Features

*   **Interactive Carbon Footprint Calculator:** Step-by-step assessment of transportation, household energy, diet, shopping, and waste management.
*   **Real-Time Analytics Dashboard:** Instant estimation, monthly CO₂ share breakdown (via SVG donut chart), and comparison against global targets and country averages.
*   **Sustainability Challenges:** Gamified action checklist with points tracker and badges.
*   **Personalized Reduction Plan:** Dynamic actionable advice customized based on calculator inputs.
*   **Education Hub:** Resources on Climate Change, Renewable Energy, Circular Economy, and Sustainable Living.

---

## 🛠️ Architecture & Tech Stack

- **Frontend:** Vanilla HTML5, CSS3 (variables, premium glassmorphism theme, responsiveness, transitions), and clean JavaScript (ES6+).
- **Web Server:** Nginx Alpine image, configured dynamically to listen on Cloud Run's `$PORT` environment variable.
- **Deployment:** Google Cloud Run (containerized deployment).

---

## 💻 Local Development

To run the project locally:

1.  **Clone the Repository:**
    ```bash
    git clone <repository-url>
    cd Prompt_war3
    ```

2.  **Run with standard static file server:**
    Simply open `index.html` in your browser or run a local dev server (e.g., Live Server in VS Code, or `python -m http.server 8000`).

---

## 🐳 Docker Containerization

The project uses Nginx to serve static files. To build and run the Docker container locally:

1.  **Build the Docker Image:**
    ```bash
    docker build -t carbonwise .
    ```

2.  **Run the Container:**
    ```bash
    docker run -d -p 8080:8080 -e PORT=8080 carbonwise
    ```
    Access the website at `http://localhost:8080`.

---

## ☁️ Cloud Run Deployment

To deploy the application to Google Cloud Run:

```bash
gcloud run deploy carbonwise \
    --source . \
    --region us-central1 \
    --allow-unauthenticated \
    --project virtual-prompt-war-495207
```
