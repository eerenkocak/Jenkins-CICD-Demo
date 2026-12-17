pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build') {
            steps {
                sh 'docker build -t jenkins-cicd-demo:${BUILD_NUMBER} .'
            }
        }

        stage('Test') {
            steps {
                sh 'docker build -f Dockerfile.test -t jenkins-cicd-demo-test:${BUILD_NUMBER} .'
                sh 'docker run --rm jenkins-cicd-demo-test:${BUILD_NUMBER}'
            }
        }

        stage('Deploy') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-creds',
                    usernameVariable: 'DH_USER',
                    passwordVariable: 'DH_TOKEN'
                )]) {
                    sh '''
                        set -e
                        IMAGE="$DH_USER/jenkins-cicd-demo:$BUILD_NUMBER"
                        echo "$DH_TOKEN" | docker login -u "$DH_USER" --password-stdin
                        docker tag jenkins-cicd-demo:$BUILD_NUMBER "$IMAGE"
                        docker push "$IMAGE"
                        docker logout

                        # İlk deploy ve sonraki Rolling Update işlemleri
                        sed "s|IMAGE_PLACEHOLDER|$IMAGE|g" kubernetes/deployment.yml | kubectl apply -f -
                        kubectl apply -f kubernetes/service.yml
                        kubectl rollout status deployment/jenkins-demo-app -n devops-egitim --timeout=300s
                    '''
                }
            }
        }
    }
}
