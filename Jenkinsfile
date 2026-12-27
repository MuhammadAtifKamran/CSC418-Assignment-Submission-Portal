pipeline {
  agent { label 'fa23-bse-039-linux' }

  environment {
    IMAGE_NAME = 'fa23-bse-039-portal'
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
          docker rm -f test-runner-${env.BUILD_NUMBER} || true
          set +e
          docker run --name test-runner-${env.BUILD_NUMBER} \
            -e JEST_JUNIT_OUTPUT_DIR=/app/test-results \
            -e JEST_JUNIT_OUTPUT_NAME=junit-docker.xml \
            ${env.FULL_TAG} \
            npx jest --runInBand --reporters=default --reporters=jest-junit
          TEST_EXIT=\$?
          set -e
          docker cp test-runner-${env.BUILD_NUMBER}:/app/test-results/junit-docker.xml test-results/junit-docker.xml || true
          docker rm -f test-runner-${env.BUILD_NUMBER} || true
          exit \$TEST_EXIT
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

    stage('Push to Docker Hub') {
      steps {
        withCredentials([usernamePassword(
          credentialsId: 'dockerhub-creds',
          usernameVariable: 'DOCKER_USER',
          passwordVariable: 'DOCKER_PASS'
        )]) {
          sh '''
            set +x
            echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
            set +e
            docker tag "$FULL_TAG" "$DOCKER_USER/$IMAGE_NAME:$GIT_SHORT_SHA" \
              && docker tag "$FULL_TAG" "$DOCKER_USER/$IMAGE_NAME:latest" \
              && docker push "$DOCKER_USER/$IMAGE_NAME:$GIT_SHORT_SHA" \
              && docker push "$DOCKER_USER/$IMAGE_NAME:latest"
            PUSH_EXIT=$?
            docker logout >/dev/null 2>&1 || true
            if [ "$PUSH_EXIT" -eq 0 ]; then
              echo "Pushed image: https://hub.docker.com/r/${DOCKER_USER}/${IMAGE_NAME} (tag: ${GIT_SHORT_SHA})"
            fi
            exit "$PUSH_EXIT"
          '''
        }
      }
    }

    stage('Deploy') {
      steps {
        sh 'docker rm -f fa23-bse-039-portal || true'
        sh 'docker compose up -d --no-build portal'
        sh 'docker compose ps'
      }
    }
  }

  post {
    always {
      sh 'docker container prune -f || true'
    }
  }
}
