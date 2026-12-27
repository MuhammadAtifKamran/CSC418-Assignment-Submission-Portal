pipeline {
  agent { label 'fa23-bse-039-linux' }

  stages {
    stage('Check Docker') {
      steps {
        sh 'docker version'
        sh 'docker compose version'
      }
    }
  }
}
