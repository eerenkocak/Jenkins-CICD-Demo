# Jenkins ile Kubernetes Rolling Update ve Rollback Otomasyonu

Bu proje, Node.js tabanlı **Jenkins-CICD-Demo** uygulamasının **Jenkins CI/CD Pipeline** aracılığıyla derlenmesini, test edilmesini, Docker Hub'a yüklenmesini ve **Kubernetes (Minikube)** ortamında **sıfır kesinti (zero-downtime) Rolling Update** stratejisiyle yayınlanmasını göstermektedir.

---

## 🔗 Proje Bağlantıları
* **GitHub Repository:** [eerenkocak/Jenkins-CICD-Demo](https://github.com/eerenkocak/Jenkins-CICD-Demo)
* **Docker Hub Image Repository:** [aeeren/jenkins-cicd-demo](https://docker.com)

---

## 🏗️ Mimari ve Dosya Yapısı

```text
Jenkins-CICD-Demo/
├── app.js                     # V1 (1.0.0) & V2 (2.0.0) HTTP sunucusu ve /health endpoint'i
├── app.test.js                # Otomatik birim (unit) test dosyası
├── package.json               # Uygulama ve test betik tanımları
├── Dockerfile                 # Uygulama container imaj tanımı
├── Dockerfile.test            # İzole test ortamı imaj tanımı
├── Jenkinsfile                # Checkout -> Build -> Test -> Deploy pipeline tanımı
└── kubernetes/
    ├── deployment.yml         # 3 replikalı RollingUpdate ve readinessProbe tanımı
    └── service.yml            # NodePort (30001) servis tanımı
```

---

## ⚙️ Uygulanan Konfigürasyon Özeti
* **Namespace:** `devops-egitim`
* **Deployment (`jenkins-demo-app`):**
  * **Replica Sayısı:** `3`
  * **Güncelleme Stratejisi:** `RollingUpdate` (`maxSurge: 1`, `maxUnavailable: 0`)
  * **Sağlık Kontrolü (`readinessProbe`):** HTTP GET `/health` (Port `3000`, `periodSeconds: 5`)
* **Service (`jenkins-demo-service`):** `NodePort` (Port `3000` → NodePort `30001`)

---

## 📊 Teslim Kriterleri ve Teknik Değerlendirme

### 1. Rolling Update Nasıl Gözlemlendi ve Sıfır Kesinti Nasıl Sağlandı?
Deployment manifest dosyasında `strategy.type: RollingUpdate`, `maxSurge: 1` ve `maxUnavailable: 0` parametreleri tanımlanmıştır. Uygulama V1 (`1.0.0`) sürümünden V2 (`2.0.0`) sürümüne güncellenirken `kubectl get pods -n devops-egitim -w` komutu ile Pod yaşam döngüsü canlı olarak izlenmiştir. 

Kubernetes mevcut 3 Pod'u kapatmadan önce 1 adet yeni V2 Pod'u (`maxSurge: 1`) oluşturmuş, bu yeni Pod'un `readinessProbe` (`/health`) kontrolünden geçip `1/1 Running` durumuna gelmesini beklemiş ve ancak o hazır olduktan sonra eski V1 Pod'larından birini sonlandırmıştır. Bu döngü tüm replikalar güncellenene kadar sırayla devam etmiş; `maxUnavailable: 0` kuralı sayesinde geçiş boyunca her an en az 3 sağlıklı Pod trafik karşılamaya devam ederek **sıfır kesinti (zero-downtime)** sağlanmıştır.

### 2. Rollout History ve Rollback (Geri Alma) Süreci
`kubectl rollout history deployment/jenkins-demo-app -n devops-egitim` komutuyla dağıtım revizyonları (`Revision 1` ve `Revision 2`) doğrulanmış, ardından `kubectl rollout undo deployment/jenkins-demo-app -n devops-egitim` komutu çalıştırılarak uygulama V2 (`aeeren/jenkins-cicd-demo:2`) sürümünden tekrar kararlı V1 (`aeeren/jenkins-cicd-demo:1`) sürümüne kesintisiz biçimde geri döndürülmüştür.

### 3. Bonus: Hatalı Readiness Probe Senaryosu ve Davranış Analizi
`readinessProbe` kontrolü yanıt vermeyen bir porta (`port: 9999`) yönlendirildiğinde yeni oluşturulan Pod `Running` durumuna geçse bile `0/1 Ready` olarak kalmış ve Service yük dengelemesine dahil edilmemiştir. Yeni Pod hazır olamadığı için Kubernetes Rolling Update sürecini otomatik olarak durdurmuş, mevcut 3 sağlıklı Pod'u (`1/1 Running`) sonlandırmayarak uygulamanın kesintiye uğramasını engellemiştir. 

Jenkins tarafında ise `kubectl rollout status --timeout=30s` komutu belirlenen sürede rollout tamamlanamadığı için hata döndürmüş (`exit code 1`) ve Pipeline yalnızca `Deploy` aşamasında durarak (`FAILURE`) hatalı sürümün yayına alınmasını önlemiştir. Ardından `kubectl rollout undo` komutu ile dağıtım önceki kararlı revizyona geri alınmıştır.
