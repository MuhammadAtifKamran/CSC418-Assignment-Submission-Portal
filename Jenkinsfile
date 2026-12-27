pipeline {
  agent { label 'fa23-bse-039-linux' }

  environment {
    IMAGE_NAME = 'fa23-bse-039-portal'
    APP_TAG    = "build-${env.BUILD_NUMBER}"
  }

  stages {
    stage('Check Docker') {
      steps {
        sh 'docker version'
        sh 'docker compose version'
      }
    }

    stage('Build') {
      steps {
        script {
          env.GIT_SHORT_SHA = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
          env.FULL_TAG = "${env.IMAGE_NAME}:${env.BUILD_NUMBER}-${env.GIT_SHORT_SHA}"
          sh "docker build -t ${env.FULL_TAG} -t ${env.IMAGE_NAME}:latest ."
        }
      }
    }

    stage('Test with Docker') {
      steps {
        sh """
          rm -rf test-results && mkdir -p test-results
          docker run --rm \
            -v "\$(pwd)/test-results:/app/test-results" \
            -e JEST_JUNIT_OUTPUT_DIR=/app/test-results \
            -e JEST_JUNIT_OUTPUT_NAME=junit-docker.xml \
            ${env.FULL_TAG} \
            npx jest --runInBand --reporters=default --reporters=jest-junit
        """
      }
      post {
        always {
          junit allowEmptyResults: true, testResults: 'test-results/junit-docker.xml'
        }
      }
    }

    stage('Test with Compose') {
      steps {
        sh 'docker compose run --rm test'
      }
    }

    stage('Deploy') {
      steps {
        sh 'docker compose up -d --no-build portal'
        sh 'docker compose ps'
      }
    }
  }

  post {
    always {
      // Remove any leftover stopped/temporary test containers just in case
      sh 'docker container prune -f || true'
    }
  }
}