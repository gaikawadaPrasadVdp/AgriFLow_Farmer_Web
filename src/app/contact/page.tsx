'use client';

import React, { useState } from 'react';
import { useToast } from '@/context';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Card, Input, Textarea, Button, Badge, Alert } from '@/components/ui';
import { publicService } from '@/services';
import { normalizeIndianPhone, parseApiError } from '@/lib/utils';
import { isValidIndianMobile } from '@/lib/validations';
import { Phone, Mail, MapPin, Send, CheckCircle2 } from 'lucide-react';

export default function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const national = normalizeIndianPhone(phone);

    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Enter a valid 10-digit mobile number (starting with 6–9).');
      return;
    }

    setSubmitting(true);
    try {
      await publicService.submitEnquiry({
        name: trimmedName,
        phone: national,
        message: message.trim() || undefined,
      });
      setSubmitted(true);
      showToast({
        title: 'Enquiry Received',
        message: 'A field representative will contact you shortly.',
        variant: 'success',
      });
      setMessage('');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero */}
      <section className="bg-forest text-white py-16 border-b border-canopy/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <Badge variant="harvest" size="md">
            Support &amp; Regional Centers
          </Badge>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
            Contact AgriFlow &amp; Sri Siva Sai Seeds
          </h1>
          <p className="text-meadow/80 text-sm sm:text-base max-w-2xl leading-relaxed">
            Reach out to our dedicated agronomists, regional seed distribution centers, and warehouse managers.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-16 bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Contact Details & Regional Centers */}
            <div className="lg:col-span-6 space-y-8">
              <div>
                <h2 className="font-display text-2xl font-bold text-forest mb-2">Farmer Support Helpline</h2>
                <p className="text-sm text-botanical-muted">
                  Our Kisan advisory team is available 6 days a week to answer all questions regarding seed varieties, booking slots, account setup, and payments.
                </p>
              </div>

              <div className="space-y-4">
                <Card className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-meadow text-canopy-deep flex items-center justify-center shrink-0">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-forest text-sm">Direct Office &amp; Toll-Free Support</h4>
                    <p className="font-mono text-base font-bold text-canopy-deep mt-0.5">+91 9502662924</p>
                    <p className="text-xs font-semibold text-forest mt-0.5">Toll-Free: 1800-425-7890</p>
                    <p className="text-xs text-botanical-muted mt-0.5">Mon - Sat: 8:00 AM - 7:00 PM</p>
                  </div>
                </Card>

                <Card className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-harvest-50 text-harvest-700 flex items-center justify-center shrink-0">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-forest text-sm">Official Email</h4>
                    <p className="text-sm font-semibold text-forest mt-0.5">support@srisivasaiseeds.com</p>
                    <p className="text-xs text-botanical-muted">Response within 24 hours</p>
                  </div>
                </Card>

                <Card className="p-5 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-meadow text-canopy-deep flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-forest text-sm">Sri Siva Sai Seeds Head Office</h4>
                    <p className="text-sm text-botanical-ink mt-0.5">
                      Plot No. 23, Phase-2, IDA, Kurnool, Andhra Pradesh 518004, India
                    </p>
                    <a
                      href="https://maps.google.com/?q=Sri+Siva+Sai+Seeds+Plot+23+Phase+2+IDA+Kurnool+Andhra+Pradesh+518004"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-semibold text-canopy hover:underline mt-1"
                    >
                      Open in Google Maps →
                    </a>
                  </div>
                </Card>
              </div>
            </div>

            {/* Quick Contact Form */}
            <div className="lg:col-span-6">
              <Card className="p-8">
                <h3 className="font-display text-xl font-bold text-forest mb-1">Send a Message</h3>
                <p className="text-xs text-botanical-muted mb-6">
                  Leave your contact details and our field representative will get in touch with you.
                </p>

                {error && (
                  <div className="mb-4">
                    <Alert variant="error" onDismiss={() => setError(null)}>
                      {error}
                    </Alert>
                  </div>
                )}

                {submitted ? (
                  <div className="p-6 rounded-2xl bg-meadow border border-canopy/30 text-center space-y-3">
                    <CheckCircle2 className="w-12 h-12 text-canopy-deep mx-auto" />
                    <h4 className="font-bold text-forest">Enquiry Received!</h4>
                    <p className="text-xs text-canopy-deep">
                      Thank you for contacting Sri Siva Sai Seeds. An agronomist from your district will call you shortly on {phone}.
                    </p>
                    <Button variant="outline" size="sm" onClick={() => setSubmitted(false)}>
                      Send Another Message
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <Input
                      label="Farmer Name"
                      placeholder="e.g. Ramesh Kumar"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />

                    <Input
                      label="Mobile Number"
                      placeholder="e.g. 9876543210"
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />

                    <Textarea
                      label="Message / Query"
                      placeholder="Describe your query regarding seeds, crop advisory, or warehouse bookings..."
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      isLoading={submitting}
                      rightIcon={<Send className="w-4 h-4" />}
                    >
                      Submit Message
                    </Button>
                  </form>
                )}
              </Card>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
