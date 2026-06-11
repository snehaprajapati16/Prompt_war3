FROM nginx:alpine

# Copy the Nginx configuration template for environment variable replacement of PORT
COPY default.conf.template /etc/nginx/templates/default.conf.template

# Copy the static website files
COPY index.html style.css script.js calculations.js /usr/share/nginx/html/

EXPOSE 8080
