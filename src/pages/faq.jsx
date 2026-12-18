import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CircleHelp, Home } from "lucide-react";

const questions = [
  {
    question: "How do I find the right property?",
    answer: "Open the Properties page to browse listings. Use the location, purpose, property type, and price filters, then select View Details for the full description, amenities, broker information, and visitor reviews.",
  },
  {
    question: "How can I request a viewing or reserve a property?",
    answer: "Open a listing and select Reserve property. Enter your name, email, phone number, and any preferred viewing details. You do not need to be signed in. The request is shared with the listing broker and EstateHub admin so they can follow up.",
  },
  {
    question: "Do I need an account to browse or reserve?",
    answer: "No. You can browse listings, contact brokers, and send a reservation request without an account. Create a customer account if you want to use the EstateHub account experience.",
  },
  {
    question: "How do property ratings and reviews work?",
    answer: "On a property's details page, choose a star rating and optionally leave a written review. Submitted ratings contribute to the property's average and are shown with the review on the listing. Brokers can see ratings for their own listings, and admins can review all submissions.",
  },
  {
    question: "How do I contact a property's broker?",
    answer: "Each listing's details page shows its assigned broker's contact information when available. Use the phone, email, or WhatsApp links to ask questions or arrange a viewing directly.",
  },
  {
    question: "How do I become an EstateHub broker?",
    answer: "Select Become A Broker in the navigation, create a broker account, and then sign in to the broker workspace. There you can add listings and follow reservation requests assigned to you.",
  },
  {
    question: "Does a reservation request complete a purchase or rental?",
    answer: "No. A request records your interest and asks the broker to contact you. Any viewing, offer, purchase, or rental agreement must be arranged directly with the broker and completed separately.",
  },
];

function FAQQuestions() {
  return (
    <section className="faq-list" aria-label="Frequently asked questions">
      {questions.map(({ question, answer }) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </section>
  );
}

function FAQContent({ home = false }) {
  const Heading = home ? "h2" : "h1";
  return (
    <>
      <header className="faq-heading">
        <span><CircleHelp size={17} /> ESTATEHUB HELP CENTRE</span>
        <Heading>{home ? "Questions? We're here to help." : "Frequently asked questions"}</Heading>
        <p>Helpful answers for finding a home, contacting a broker, and using EstateHub.</p>
      </header>
      <FAQQuestions />
      <p className="faq-contact">
        Ready to explore? <Link to="/properties">Browse properties</Link> or{" "}
        <Link to="/login">sign in or create an account</Link>.
      </p>
    </>
  );
}

export function HomeFAQ() {
  return (
    <section className="faq-home-section" id="faq">
      <FAQContent home />
    </section>
  );
}

function FAQ() {
  return (
    <main className="faq-page">
      <nav className="faq-nav">
        <Link to="/" className="auth-logo"><Home size={25} /> EstateHub</Link>
        <Link to="/"><ArrowLeft size={17} /> Back to home</Link>
      </nav>
      <FAQContent />
    </main>
  );
}

export default FAQ;
